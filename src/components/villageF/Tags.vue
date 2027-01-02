<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import type { PosterWall, Stencil } from '~/data/villageFTags'
import type { TagCut as Cut } from '~/utils/villageF/tag/cuts'
import { Howler } from 'howler'
import { VF_TAG_SLOWDOWN, VF_TAGS_MAX } from '~/data/villageF'
import { vfPosterArtUrl } from '~/data/villageFPosterArt'
import { VF_STENCILS, vfWalls } from '~/data/villageFTags'
import { TAG_FONTS } from '~/utils/villageF/tag/cuts'
import { mountTag } from '~/utils/villageF/tag/engine'

/**
 * Les tags : ruiner les affiches des fachos au pochoir. Plus il y a de murs
 * tagués avant d'infiltrer, moins les gardes repèrent vite.
 */
const props = defineProps<{ mission: VfMissionId }>()

interface State { mode: 'free' | 'place' | 'stuck', card: { x: number, top: number, bottom: number } | null, shaking: boolean, canUndo: boolean }

const k = 'components.villageF.Tags'
const { t, tm, rt, locale } = useI18n()
const store = useVillageFStore()
const audio = useAudioStore()
const paused = inject('vf-paused', ref(false))
const gallery = useTagGallery()
const galleryOpen = ref(false)
/** Une affiche par mur ouvert : les pochoirs ajoutés la mettent à jour. */
let shotId = ''

const COLORS = [
  ['black', '#0b0b0f'],
  ['red', '#f43f5e'],
  ['yellow', '#facc15'],
  ['green', '#22c55e'],
  ['blue', '#38bdf8'],
  ['purple', '#a855f7'],
  ['white', '#ffffff'],
] as const
const FREE: Cut = {
  id: 'free',
  free: true,
  size: 0,
  need: 0,
}

const words = (id: string) => (tm(`${k}.words.${id}`) as string[]).map(line => rt(line))
function toCut(s: Stencil): Cut {
  return {
    ...s,
    text: s.text
      ? words(s.id)
      : undefined,
    font: s.text ? 'Pochoir' : undefined,
  }
}
function cutName(cut: Cut) {
  if (cut.free)
    return t(`${k}.free`)
  if (cut.strike || cut.insert)
    return t(`${k}.twists.${cut.id}.name`)
  if (cut.text && (cut.id.startsWith('draw-') || cut.stamp))
    return cut.text?.join(' ') ?? t(`${k}.groups.sign`)
  return cut.id.startsWith('draw-')
    ? t(`${k}.drawing`)
    : t(`${k}.names.${cut.id}`)
}

const index = ref(0)
/** Les affiches de ce village, dans un ordre nouveau à chaque visite. */
const walls = vfWalls(props.mission)
const wall = computed<PosterWall>(() => walls[index.value])
/** Le détournement d'un mur à slogan : son seul pochoir. */
function twist(w: PosterWall): Cut {
  const key = `${k}.twists.${w.id}`
  return w.id === 'order'
    ? {
        id: w.id,
        size: 1,
        need: 0,
        insert: {
          at: t(`${key}.at`),
          letter: t(`${key}.letter`),
        },
      }
    : {
        id: w.id,
        size: 1,
        need: 0,
        strike: t(`${key}.strike`),
      }
}

const color = ref<string>(COLORS[1][1])
const cap = ref(1)
/** Le pochoir en main : aucun tant que le joueur n'en prend pas un. */
const cut = shallowRef<Cut>(FREE)
/** Le dernier choisi dans la fenêtre : un appui le repose. */
const chosen = shallowRef<Cut>(cut.value)
const state = ref<State>({
  mode: 'free',
  card: null,
  shaking: false,
  canUndo: false,
})
/** Ce qui vient de se passer, quelques secondes, à la place de la consigne. */
const news = ref('')
const { start: forget, stop: keep } = useTimeoutFn(() => (news.value = ''), 3500, { immediate: false })
function say(text: string) {
  keep()
  news.value = text
  forget()
}
const shots = ref(0)
const stars = ref(0)
/** Murs ruinés depuis l'ouverture de l'écran. */
const tagged = ref(new Set<string>())
/** L'affiche a changé depuis sa dernière mise en galerie. */
let dirty = false

const total = computed(() => Object.values(store.stencils).reduce((sum, n) => sum + n, 0))
const best = computed(() => store.tags[props.mission] ?? 0)

const stage = ref<HTMLElement>()
const { width: stageWidth, height: stageHeight } = useElementSize(stage)
const wallCanvas = ref<HTMLCanvasElement>()
const art = ref<HTMLCanvasElement>()
const paint = ref<HTMLCanvasElement>()
const guide = ref<HTMLCanvasElement>()
const can = ref<HTMLElement>()
let engine: ReturnType<typeof mountTag> | null = null

function poster() {
  const w = wall.value
  const slogan = w.twist
    ? t(`${k}.slogans.${w.id}`)
    : rt((tm(w.art
        ? `${k}.art.${w.art}.slogans`
        : `${k}.posters.${props.mission}.${w.who}`) as string[])[w.slogan!])
  return {
    id: w.who,
    bk: w.bk,
    ink: w.ink,
    acc: w.acc,
    // « : », « ! » et « ? » ne passent jamais seuls à la ligne
    slogan: slogan.replace(/ (?=[:!?])/g, '\u00A0'),
    sign: t(`${k}.signs.${w.twist
      ? w.id
      : w.by ?? w.who}`),
    plain: w.plain,
    portrait: w.art
      ? vfPosterArtUrl(w.art)
      : w.plain === undefined
        ? `/characters/${w.character}/${w.character}-w512.webp`
        : null,
  }
}

const hint = computed(() => t(`${k}.${state.value.mode === 'free'
  ? 'hintFree'
  : state.value.mode === 'stuck'
    ? 'hintPaint'
    : cut.value.stamp ? 'hintSign' : 'hint'}`))

async function loadWall() {
  news.value = ''
  stars.value = 0
  dirty = false
  shotId = `${wall.value.id}-${Date.now()}`
  cut.value = FREE
  await engine?.load(poster(), cut.value)
}

/** L'affiche part dans la galerie sans rien demander. */
function keepShot() {
  if (!dirty || !engine)
    return
  dirty = false
  void gallery.save(shotId, engine.snapshot())
}

function ruined() {
  dirty = true
  tagged.value.add(wall.value.id)
  store.winTags(props.mission, tagged.value.size)
}

onMounted(() => {
  const volume = audio.allows('village')
    ? audio.sfxVolume
    : 0
  engine = mountTag({
    stage: stage.value!,
    wall: wallCanvas.value!,
    art: art.value!,
    paint: paint.value!,
    guide: guide.value!,
    can: can.value!,
  }, {
    color: color.value,
    fonts: TAG_FONTS,
    audio: volume > 0 && Howler.ctx && Howler.masterGain
      ? { ctx: Howler.ctx, destination: Howler.masterGain, volume }
      : null,
    onState: (value: State) => (state.value = value),
    onTap: () => apply(),
    onPaint: ruined,
  })
  void loadWall()
})
watch(paused, on => on && engine?.hush())
onBeforeUnmount(() => {
  keepShot()
  engine?.dispose()
})
watch(locale, () => void loadWall())

// Un pochoir effacé de la collection ne se repose plus.
watch(() => store.drawings, (list) => {
  if (chosen.value.id.startsWith('draw-') && !list.some(d => d.id === chosen.value.id))
    chosen.value = FREE
})

async function choose(next: Cut) {
  cut.value = next
  if (!next.free && !next.stamp && !next.strike && !next.insert)
    chosen.value = next
  stars.value = 0
  news.value = ''
  audio.playSynthSfx('vfTap')
  await engine?.choose(next)
}

/** Toucher le pochoir : le coller ; toucher la signature : la poser. */
function apply() {
  if (cut.value.stamp) {
    engine?.stamp()
    cut.value = FREE
    dirty = true
    audio.playSynthSfx('vfStick')
  }
  else {
    engine?.stick()
    audio.playSynthSfx('vfStick')
  }
}

function peel() {
  const done = cut.value
  audio.playSynthSfx('vfPeel')
  engine?.peel((covered: number) => {
    cut.value = FREE
    // Aucune retenue : on retire quand on veut, les étoiles récompensent le trou bien rempli.
    const note = covered >= 0.85
      ? 3
      : covered >= 0.6
        ? 2
        : covered >= 0.3
          ? 1
          : 0
    if (!note)
      return
    const before = total.value
    store.keepStencil(done.id, note, VF_STENCILS.some(s => s.id === done.id))
    stars.value = note
    shots.value++
    ruined()
    keepShot()
    dirty = true
    const gained = VF_STENCILS.filter(s => s.need > before && s.need <= total.value).length
    if (gained) {
      say(t(`${k}.unlocked`, { n: gained }))
    }
    else if (done.strike || done.insert) {
      say(t(`${k}.now`, {
        text: t(`${k}.twists.${wall.value.id}.after`),
      }))
    }
    else {
      say(`${t(`${k}.done`)} ${'★'.repeat(note)}`)
    }
    audio.playSynthSfx(gained
      ? 'lootRare'
      : `vfWallDone${note as 1 | 2 | 3}`)
  })
}

function discard() {
  void choose(FREE)
}
/** Reprendre le pochoir : le détournement sur son affiche, sinon le dernier choisi. */
const back = computed(() => wall.value.twist
  ? twist(wall.value)
  : chosen.value.free ? null : chosen.value)

function undo() {
  audio.playSynthSfx('vfTap')
  stars.value = 0
  news.value = ''
  engine?.undo()
}
function clearWall() {
  audio.playSynthSfx('vfTap')
  engine?.clear()
  stars.value = 0
  dirty = false
}
function nextWall() {
  keepShot()
  audio.playSynthSfx('vfPlaceIn')
  index.value = (index.value + 1) % walls.length
  void loadWall()
}

function pickColor(value: string) {
  color.value = value
  engine?.color(value)
  engine?.shake()
}
function nextCap() {
  cap.value = (cap.value + 1) % 3
  audio.playSynthSfx('vfTap')
  engine?.cap(cap.value)
}
const capName = computed(() => rt((tm(`${k}.caps`) as string[])[cap.value]))

/** Les petites signatures : ton pseudo dans trois écritures, et trois marques. */
const player = usePlayerStore()
const signatures = computed<Cut[]>(() => {
  const name = (player.pseudo || 'SHLAG').slice(0, 12)
  const mark = (id: string) => VF_STENCILS.find(s => s.id === id)!
  return [
    ...(['Marqueur', 'Coulure', 'Bulles'] as const).map((font, i) => ({
      id: `sig-${i}`,
      text: [name],
      font,
      size: 0.42,
      need: 0,
      stamp: true,
    })),
    {
      id: 'sig-161',
      text: ['161'],
      font: 'Graff',
      size: 0.3,
      need: 0,
      stamp: true,
    },
    ...[
      'rainbowHeart',
      'star',
      'anarchyA',
      'bolt',
    ].map(id => ({
      id: `sig-${id}`,
      d: mark(id).d,
      line: mark(id).line,
      size: 0.18,
      need: 0,
      stamp: true,
    })),
  ]
})

const picking = ref(false)
const all = computed<Cut[]>(() => VF_STENCILS.map(toCut))

/** Les boutons suivent le pochoir : dessous, ou dessus quand il touche le bas. */
const ACTIONS = 44
const actions = computed(() => {
  const card = state.value.card
  if (!card)
    return null
  const below = card.bottom + 6
  const top = below + ACTIONS <= stageHeight.value
    ? below
    : card.top - ACTIONS - 6 >= 0
      ? card.top - ACTIONS - 6
      : stageHeight.value - ACTIONS - 4
  const half = 92
  return {
    top: `${top}px`,
    left: `${Math.max(half, Math.min(stageWidth.value - half, card.x))}px`,
  }
})
</script>

<template>
  <div class="tags">
    <header class="tags__head">
      <span class="shrink-0 font-bold">{{ t(`${k}.wall`, { n: index + 1, total: walls.length }) }} · ★ {{ total }}</span>
      <span class="min-w-0 flex-1 truncate text-right" :class="best ? 'text-green-700 font-bold dark:text-green-400' : 'opacity-70'">
        {{ best ? t(`${k}.effect`, { n: Math.round(best * VF_TAG_SLOWDOWN * 100) }) : t(`${k}.noEffect`) }}
      </span>
      <button type="button" class="tags__gallery" :aria-label="t(`${k}.gallery`)" data-test="vf-tags-gallery" @click="galleryOpen = true">
        <span class="i-carbon:image" aria-hidden="true" />
      </button>
      <span class="shrink-0" :aria-label="t(`${k}.tagged`, { n: Math.min(tagged.size, VF_TAGS_MAX) })">{{ Math.min(tagged.size, VF_TAGS_MAX) }}/{{ VF_TAGS_MAX }}</span>
    </header>

    <div ref="stage" class="tags__stage">
      <canvas ref="wallCanvas" :aria-label="t(`${k}.stage`)" />
      <canvas ref="art" />
      <canvas ref="guide" class="tags__guide" />
      <canvas ref="paint" />
      <!-- la note passe et s'efface : on continue de peindre -->
      <p v-if="stars" :key="shots" class="tags__flash" aria-hidden="true">
        {{ '★'.repeat(stars) }}{{ '☆'.repeat(3 - stars) }}
      </p>
      <div ref="can" class="tags__can" :class="{ 'tags__can--shaking': state.shaking, 'tags__can--away': state.mode === 'place' }">
        <svg viewBox="0 0 56 100" aria-hidden="true">
          <rect x="22" y="2" width="12" height="10" rx="2" fill="#e5e7eb" />
          <rect x="18" y="11" width="20" height="9" rx="3" fill="#9ca3af" />
          <rect x="6" y="20" width="44" height="76" rx="10" fill="#d1d5db" stroke="#111" stroke-width="2" />
          <rect x="6" y="36" width="44" height="42" :fill="color" />
        </svg>
      </div>
      <!-- posés sur le pochoir : tout se fait là où l'on regarde -->
      <div v-if="actions" class="tags__actions" :style="actions" @pointerdown.stop>
        <button v-if="state.mode === 'place'" type="button" class="tags__do" data-test="vf-tags-apply" @click="apply">
          <span class="i-carbon:checkmark" aria-hidden="true" />
          {{ t(`${k}.${cut.stamp ? 'signHere' : 'apply'}`) }}
        </button>
        <button v-else type="button" class="tags__do" data-test="vf-tags-peel" @click="peel">
          <span class="i-carbon:checkmark" aria-hidden="true" />
          {{ t(`${k}.peel`) }}
        </button>
        <button type="button" class="tags__drop" :aria-label="t(`${k}.discard`)" data-test="vf-tags-discard" @click="discard">
          <span class="i-carbon:close" aria-hidden="true" />
        </button>
      </div>
      <button v-else-if="back && state.mode === 'free' && cut.free" type="button" class="tags__again" data-test="vf-tags-again" @pointerdown.stop @click="choose(back)">
        <span class="tags__thumb"><VillageFStencilArt :cut="back" mini /></span>
        {{ wall.twist ? cutName(back) : t(`${k}.again`) }}
      </button>
    </div>

    <p class="tags__msg" aria-live="polite">
      {{ news || hint }}
    </p>

    <div class="tags__tray">
      <div class="tags__row">
        <button v-for="[name, value] in COLORS" :key="name" type="button" class="tags__color" :style="{ background: value }" :aria-label="t(`${k}.color`, { name: t(`${k}.colors.${name}`) })" :aria-pressed="color === value" @click="pickColor(value)" />
        <button type="button" class="tags__tool" :aria-label="t(`${k}.cap`, { name: capName })" data-test="vf-tags-cap" @click="nextCap">
          <i :style="{ width: `${0.45 + cap * 0.4}rem`, height: `${0.45 + cap * 0.4}rem` }" aria-hidden="true" />
        </button>
      </div>
      <div class="tags__row">
        <button v-tooltip="t(`${k}.pick`)" type="button" class="tags__pick" data-test="vf-tags-pick" :aria-label="t(`${k}.pick`)" @click="picking = true">
          <span class="tags__thumb"><VillageFStencilArt :cut="cut" mini /></span>
          <span class="tags__label">{{ t(`${k}.stencil`) }}</span>
          <span class="tags__more i-carbon:chevron-up" aria-hidden="true" />
        </button>
        <button type="button" class="tags__tool" :disabled="!state.canUndo" :aria-label="t(`${k}.undo`)" data-test="vf-tags-undo" @click="undo">
          <span class="i-carbon:undo" aria-hidden="true" />
        </button>
        <button type="button" class="tags__tool" :disabled="!state.canUndo" :aria-label="t(`${k}.clear`)" data-test="vf-tags-clear" @click="clearWall">
          <span class="i-carbon:trash-can" aria-hidden="true" />
        </button>
        <button type="button" class="tags__next" data-test="vf-tags-next" @click="nextWall">
          {{ t(`${k}.next`) }}
          <span class="i-carbon:arrow-right" aria-hidden="true" />
        </button>
      </div>
    </div>

    <VillageFGallery v-model="galleryOpen" />

    <VillageFStencilPicker v-model="picking" :stencils="all" :signatures="signatures" :special="wall.twist ? twist(wall) : null" :current="cut" :total="total" :name="cutName" @pick="choose" />
  </div>
</template>

<style>
/* Polices libres (licence OFL, Fontsource) des pochoirs de lettres. */
@font-face {
  font-family: 'Pochoir';
  src: url('/fonts/tags/pochoir.woff2') format('woff2');
}
@font-face {
  font-family: 'Marqueur';
  src: url('/fonts/tags/marqueur.woff2') format('woff2');
}
@font-face {
  font-family: 'Bombe';
  src: url('/fonts/tags/bombe.woff2') format('woff2');
}
@font-face {
  font-family: 'Coulure';
  src: url('/fonts/tags/coulure.woff2') format('woff2');
}
@font-face {
  font-family: 'Graff';
  src: url('/fonts/tags/graff.woff2') format('woff2');
}
@font-face {
  font-family: 'Bulles';
  src: url('/fonts/tags/bulles.woff2') format('woff2');
}
</style>

<style scoped>
.tags {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
  min-height: 0;
  user-select: none;
}
.tags__head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
}
.tags__stage {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border-radius: 0.75rem;
  cursor: crosshair;
  touch-action: none;
}
.tags__stage canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.tags__can {
  position: absolute;
  top: 0;
  left: 0;
  width: 54px;
  height: 96px;
  pointer-events: none;
}
/* On déplace un pochoir : pas de bombe, seulement le curseur de déplacement. */
.tags__can--away {
  visibility: hidden;
}
.tags__can--rest {
  transition: transform 0.25s ease-out;
}
.tags__can svg {
  width: 100%;
  height: 100%;
}
.tags__can--shaking svg {
  animation: can-shake 0.16s ease-in-out infinite alternate;
}
@keyframes can-shake {
  from {
    transform: translateY(-34px) rotate(-6deg);
  }
  to {
    transform: translateY(30px) rotate(6deg);
  }
}
.tags__guide.lift {
  animation: lift 0.7s ease-in forwards;
}
@keyframes lift {
  25% {
    transform: translateY(-14px) rotate(-2deg) scale(1.03);
  }
  to {
    opacity: 0;
    transform: translateY(-110%) rotate(-14deg);
  }
}
.tags__msg {
  height: 1.25rem;
  margin: 0;
  overflow: hidden;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.25rem;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tags__actions {
  position: absolute;
  z-index: 2;
  display: flex;
  gap: 0.375rem;
  transform: translateX(-50%);
  white-space: nowrap;
}
.tags__do,
.tags__drop,
.tags__again {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  height: 2.75rem;
  border: 2px solid #15131c;
  border-radius: 9999px;
  font-weight: 800;
  cursor: pointer;
}
.tags__do {
  padding: 0 1rem;
  background: #16a34a;
  color: #fff;
}
.tags__drop {
  width: 2.75rem;
  background: #fffaf0;
  color: #15131c;
  font-size: 1.25rem;
}
.tags__again {
  position: absolute;
  bottom: 0.375rem;
  left: 0.375rem;
  padding: 0 0.875rem 0 0.5rem;
  background: #fffaf0;
  color: #15131c;
  font-size: 0.8125rem;
}
.tags__flash {
  position: absolute;
  top: 8%;
  right: 0;
  left: 0;
  margin: 0;
  color: #fbbf24;
  font-size: 2.75rem;
  text-align: center;
  text-shadow: 0 2px 6px #000;
  pointer-events: none;
  animation: flash 2.2s ease both;
}
@keyframes flash {
  0% {
    opacity: 0;
    transform: scale(1.8);
  }
  12%,
  75% {
    opacity: 1;
    transform: scale(1);
  }
  to {
    opacity: 0;
  }
}
.tags__gallery {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  margin: -0.5rem 0;
  border: 0;
  background: none;
  color: inherit;
  font-size: 1.125rem;
  cursor: pointer;
}
/* Deux rangées : la peinture, puis le pochoir et « Mur suivant » en bas à droite. */
.tags__tray {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  width: 100%;
  max-width: 36rem;
  align-self: center;
  container-type: inline-size;
}
.tags__row {
  display: flex;
  gap: 0.25rem;
  height: 2.75rem;
}
.tags__pick,
.tags__tool,
.tags__next {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid rgb(128 128 150 / 0.35);
  border-radius: 0.75rem;
  background: rgb(128 128 150 / 0.1);
  color: inherit;
  font-weight: 800;
  cursor: pointer;
}
.tags__pick {
  flex: 1;
  justify-content: flex-start;
  gap: 0.5rem;
  min-width: 0;
  overflow: hidden;
  padding: 0 0.5rem;
  font-size: 0.8125rem;
}
.tags__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tags__more {
  flex: none;
  margin-left: auto;
}
/* Petit écran : la vignette et le chevron disent assez ce qu'on ouvre. */
@container (max-width: 22rem) {
  .tags__label {
    display: none;
  }
}
.tags__thumb {
  display: grid;
  flex: none;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  overflow: hidden;
}
.tags__tool {
  width: 2.75rem;
  flex: none;
  font-size: 1.25rem;
}
.tags__tool:disabled {
  cursor: default;
  opacity: 0.35;
}
.tags__tool i {
  display: block;
  border-radius: 9999px;
  background: currentcolor;
}
.tags__next {
  flex: none;
  gap: 0.375rem;
  padding: 0 0.875rem;
  border-color: #6d28d9;
  background: #6d28d9;
  color: #fff;
  font-size: 0.875rem;
  white-space: nowrap;
}
.tags__color {
  flex: 1;
  min-width: 0;
  border: 3px solid rgb(128 128 150 / 0.35);
  border-radius: 0.625rem;
  cursor: pointer;
}
.tags__color[aria-pressed='true'] {
  border-color: #8b5cf6;
  box-shadow: inset 0 0 0 2px #fff;
}
/* Fenêtre très basse : l'affiche d'abord. L'en-tête et la consigne se posent
   sur les briques. */
@media (max-height: 34rem) {
  .tags {
    position: relative;
  }
  .tags__head {
    position: absolute;
    top: 0.25rem;
    right: 0.25rem;
    left: 0.25rem;
    z-index: 1;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
    pointer-events: none;
  }
  .tags__head > :nth-child(2) {
    display: none;
  }
  .tags__head > span {
    padding: 0.125rem 0.375rem;
    border-radius: 0.375rem;
    background: rgb(20 12 16 / 0.85);
    color: #fff;
  }
  .tags__gallery {
    position: absolute;
    top: 0;
    right: 0;
    margin: 0;
    border-radius: 0.625rem;
    background: rgb(20 12 16 / 0.85);
    color: #fff;
    pointer-events: auto;
  }
  .tags__msg {
    display: none;
  }
}
:global(html.reduce-motion .tags__can--rest),
:global(html.reduce-motion .tags__flash),
:global(html.reduce-motion .tags__can svg),
:global(html.reduce-motion .tags__guide.lift) {
  animation: none !important;
}
</style>
