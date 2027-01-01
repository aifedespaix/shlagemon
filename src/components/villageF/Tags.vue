<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import type { PosterWall, Stencil } from '~/data/villageFTags'
import type { TagCut as Cut } from '~/utils/villageF/tag/cuts'
import { Howler } from 'howler'
import { VF_TAG_SLOWDOWN, VF_TAGS_MAX } from '~/data/villageF'
import { VF_STENCILS, VF_WALLS } from '~/data/villageFTags'
import { TAG_FONTS } from '~/utils/villageF/tag/cuts'
import { mountTag } from '~/utils/villageF/tag/engine'

/**
 * Les tags : ruiner les affiches des fachos au pochoir. Plus il y a de murs
 * tagués avant d'infiltrer, moins les gardes repèrent vite.
 */
const props = defineProps<{ mission: VfMissionId }>()

interface State { phase: 'place' | 'paint' | 'done', ready: boolean, percent: number, zoom: number, paint: number, shaking: boolean }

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
  if (cut.id === 'mine')
    return cut.text!.join(' ')
  return cut.id.startsWith('draw-')
    ? t(`${k}.drawing`)
    : t(`${k}.names.${cut.id}`)
}

const index = ref(0)
const wall = computed<PosterWall>(() => VF_WALLS[index.value])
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
const cut = shallowRef<Cut>(toCut(VF_STENCILS[0]))
const state = ref<State>({
  phase: 'place',
  ready: false,
  percent: 0,
  zoom: 100,
  paint: 100,
  shaking: false,
})
const message = ref('')
const shots = ref(0)
const result = ref<null | { stars: number, gained: string[] }>(null)
/** Murs ruinés depuis l'ouverture de l'écran. */
const tagged = ref(new Set<string>())

const total = computed(() => Object.values(store.stencils).reduce((sum, n) => sum + n, 0))
const best = computed(() => store.tags[props.mission] ?? 0)

const stage = ref<HTMLElement>()
const wallCanvas = ref<HTMLCanvasElement>()
const art = ref<HTMLCanvasElement>()
const paint = ref<HTMLCanvasElement>()
const guide = ref<HTMLCanvasElement>()
const can = ref<HTMLElement>()
let engine: ReturnType<typeof mountTag> | null = null

function poster() {
  const w = wall.value
  return {
    id: w.who,
    bk: w.bk,
    ink: w.ink,
    acc: w.acc,
    slogan: t(`${k}.slogans.${w.id}`),
    sign: t(`${k}.signs.${w.id}`),
    portrait: `/characters/${w.character}/${w.character}-w512.webp`,
  }
}

/** Le dernier pochoir enlevé : un appui le remet. */
const last = shallowRef<Cut | null>(null)

function hint() {
  return t(`${k}.${cut.value.free
    ? 'hintFree'
    : cut.value.strike || cut.value.insert
      ? 'hintPaint'
      : 'hint'}`)
}

async function loadWall() {
  result.value = null
  last.value = null
  shotId = `${wall.value.id}-${Date.now()}`
  cut.value = wall.value.twist
    ? twist(wall.value)
    : (cut.value.strike || cut.value.insert
        ? toCut(VF_STENCILS[0])
        : cut.value)
  message.value = hint()
  await engine?.load(poster(), cut.value)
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
    onState: (value: State) => {
      if (value.phase === 'paint' && value.ready && !state.value.ready && !cut.value.free)
        message.value = t(`${k}.ready`)
      state.value = value
    },
    onEmpty: () => {
      message.value = t(`${k}.empty`)
      audio.playSynthSfx('vfDeny')
    },
  })
  void loadWall()
})
watch(paused, on => on && engine?.hush())
onBeforeUnmount(() => engine?.dispose())
watch(locale, () => void loadWall())

async function choose(next: Cut) {
  if (!cut.value.free)
    last.value = cut.value
  cut.value = next
  result.value = null
  message.value = hint()
  audio.playSynthSfx('vfTap')
  await engine?.choose(next)
}

function finished(stars: number) {
  const before = total.value
  // Le tag libre n'a pas de note : un coup de bombe suffit à ruiner le mur.
  if (stars > 0 || (cut.value.free && state.value.paint < 100)) {
    store.keepStencil(cut.value.id, stars, VF_STENCILS.some(s => s.id === cut.value.id))
    tagged.value.add(wall.value.id)
    store.winTags(props.mission, tagged.value.size)
  }
  const gained = VF_STENCILS.filter(s => s.need > before && s.need <= total.value).map(s => t(`${k}.names.${s.id}`))
  shots.value++
  result.value = { stars, gained }
  if (engine)
    void gallery.save(shotId, engine.snapshot())
  audio.playSynthSfx(gained.length
    ? 'lootRare'
    : stars > 2
      ? 'vfWallDone3'
      : stars > 1
        ? 'vfWallDone2'
        : 'vfWallDone1')
}

/** Un seul gros bouton : poser, puis retirer (ou signer). */
function main() {
  if (state.value.phase === 'place') {
    engine?.stick()
    audio.playSynthSfx('vfStick')
    message.value = t(`${k}.hintPaint`)
  }
  else if (!engine?.finish(finished)) {
    message.value = t(`${k}.missing`)
    audio.playSynthSfx('vfDeny')
  }
  else if (!cut.value.free) {
    audio.playSynthSfx('vfPeel')
  }
}
const mainLabel = computed(() => {
  if (state.value.phase === 'place')
    return t(`${k}.stick`)
  if (cut.value.free)
    return t(`${k}.validate`)
  return state.value.ready
    ? t(`${k}.remove`)
    : t(`${k}.removeAt`, { n: state.value.percent })
})

const verdict = computed(() => {
  const text = cut.value.free
    ? t(`${k}.signed`)
    : wall.value.twist
      ? t(`${k}.now`, {
          text: t(`${k}.twists.${wall.value.id}.after`),
        })
      : t(`${k}.done`)
  return result.value?.stars
    ? `${text} ${'★'.repeat(result.value.stars)}`
    : text
})

function restart() {
  audio.playSynthSfx('vfTap')
  result.value = null
  message.value = hint()
  engine?.reset()
}
function nextWall() {
  audio.playSynthSfx('vfPlaceIn')
  index.value = (index.value + 1) % VF_WALLS.length
  void loadWall()
}
function another() {
  void choose(cut.value.free
    ? toCut(VF_STENCILS[0])
    : cut.value)
}

function pickColor(value: string) {
  color.value = value
  audio.playSynthSfx('vfTap')
  engine?.color(value)
}
function pickCap(value: number) {
  cap.value = value
  audio.playSynthSfx('vfTap')
  engine?.cap(value)
}

const picking = ref(false)
const all = computed<Cut[]>(() => VF_STENCILS.map(toCut))
/** Sur une affiche à détourner, son seul pochoir se remet toujours. */
const back = computed(() => wall.value.twist
  ? twist(wall.value)
  : last.value)
function takeOff() {
  if (cut.value.free) {
    if (back.value)
      void choose(back.value)
  }
  else {
    void choose(FREE)
  }
}
function nextCap() {
  pickCap((cap.value + 1) % 3)
}
</script>

<template>
  <div class="tags">
    <header class="tags__head">
      <span class="shrink-0 font-bold">{{ t(`${k}.wall`, { n: index + 1, total: VF_WALLS.length }) }} · ★ {{ total }}</span>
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
      <!-- la note passe et s'efface : on admire ensuite -->
      <p v-if="result?.stars" :key="shots" class="tags__flash" aria-hidden="true">
        {{ '★'.repeat(result.stars) }}{{ '☆'.repeat(3 - result.stars) }}
      </p>
      <div v-show="!result" ref="can" class="tags__can" :class="{ 'tags__can--shaking': state.shaking }">
        <svg viewBox="0 0 56 100" aria-hidden="true">
          <rect x="22" y="2" width="12" height="10" rx="2" fill="#e5e7eb" />
          <rect x="18" y="11" width="20" height="9" rx="3" fill="#9ca3af" />
          <rect x="6" y="20" width="44" height="76" rx="10" fill="#d1d5db" stroke="#111" stroke-width="2" />
          <rect x="6" y="36" width="44" height="42" :fill="color" />
        </svg>
      </div>
    </div>

    <p class="tags__msg" aria-live="polite">
      {{ result ? verdict : message }}
    </p>

    <div v-if="result" class="tags__end" data-test="vf-tags-end">
      <p class="tags__gained">
        {{ result.gained.length ? t(`${k}.unlocked`, { list: result.gained.join(', ') }) : t(`${k}.saved`) }}
      </p>
      <div class="flex justify-center gap-2">
        <UiButton v-if="!wall.twist" variant="tonal" native-type="button" @click="another">
          {{ t(`${k}.another`) }}
        </UiButton>
        <UiButton native-type="button" data-test="vf-tags-next" @click="nextWall">
          {{ t(`${k}.next`) }}
        </UiButton>
      </div>
    </div>

    <div v-show="!result" class="tags__bar">
      <label v-if="state.phase === 'place'" class="tags__size">
        <span>{{ t(`${k}.size`) }}</span>
        <input type="range" min="40" max="250" :value="state.zoom" :disabled="!!(cut.strike || cut.insert)" @input="engine?.zoom(Number(($event.target as HTMLInputElement).value))">
      </label>
      <template v-else>
        <div class="tags__gauge" role="meter" :aria-label="t(`${k}.paint`)" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="state.paint">
          <i :style="{ width: `${state.paint}%`, background: color === '#0b0b0f' ? '#8b93a7' : color }" />
        </div>
        <UiButton variant="outline" tone="neutral" size="sm" native-type="button" @click="engine?.refill(0.34)">
          {{ t(`${k}.shake`) }}
        </UiButton>
      </template>
      <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" :aria-label="t(`${k}.restart`)" @click="restart">
        <span class="i-carbon:restart" aria-hidden="true" />
      </UiButton>
      <UiButton size="sm" native-type="button" :variant="state.phase === 'paint' && !state.ready ? 'tonal' : 'plain'" data-test="vf-tags-main" @click="main">
        {{ mainLabel }}
      </UiButton>
    </div>

    <div v-show="!result" class="tags__tray">
      <div class="tags__row">
        <button type="button" class="tags__pick" :disabled="wall.twist" data-test="vf-tags-pick" @click="picking = true">
          <span class="tags__thumb"><VillageFStencilArt :cut="cut" /></span>
          <span class="min-w-0 flex-1 text-left">
            <small>{{ t(`${k}.stencil`) }}</small>
            <b>{{ cut.free ? t(`${k}.none`) : cutName(cut) }}</b>
          </span>
          <span v-if="!wall.twist" class="i-carbon:chevron-up shrink-0" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="tags__toggle"
          :disabled="cut.free && !back"
          :aria-label="cut.free ? (back ? t(`${k}.putBackLabel`, { name: cutName(back) }) : t(`${k}.putBack`)) : t(`${k}.takeOffLabel`, { name: cutName(cut) })"
          data-test="vf-tags-toggle"
          @click="takeOff"
        >
          <span :class="cut.free ? 'i-carbon:redo' : 'i-carbon:close'" aria-hidden="true" />
          {{ cut.free ? t(`${k}.putBack`) : t(`${k}.takeOff`) }}
        </button>
        <button type="button" class="tags__cap" :aria-label="t(`${k}.cap`, { name: rt((tm(`${k}.caps`) as string[])[cap]) })" @click="nextCap">
          <i :style="{ width: `${0.4 + cap * 0.35}rem`, height: `${0.4 + cap * 0.35}rem` }" aria-hidden="true" />
          {{ rt((tm(`${k}.caps`) as string[])[cap]) }}
        </button>
      </div>
      <div class="tags__row">
        <button v-for="[name, value] in COLORS" :key="name" type="button" class="tags__color" :style="{ background: value }" :aria-label="t(`${k}.color`, { name: t(`${k}.colors.${name}`) })" :aria-pressed="color === value" @click="pickColor(value)" />
      </div>
    </div>

    <VillageFGallery v-model="galleryOpen" />

    <VillageFStencilPicker v-model="picking" :stencils="all" :current="cut" :total="total" :name="cutName" @pick="choose" />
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
/* même hauteur que barre + plateau : l'affiche ne change pas de taille */
.tags__end {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 0.5rem;
  height: 8.25rem;
  overflow: hidden;
  text-align: center;
}
.tags__gained {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  font-size: 0.8125rem;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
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
.tags__bar {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2.75rem;
}
.tags__size,
.tags__gauge {
  flex: 1;
  min-width: 0;
}
.tags__size {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 700;
}
.tags__size input {
  flex: 1;
  min-width: 0;
  height: 2.5rem;
}
.tags__gauge {
  height: 0.75rem;
  overflow: hidden;
  border-radius: 9999px;
  background: rgb(128 128 150 / 0.3);
}
.tags__gauge i {
  display: block;
  height: 100%;
}
/* Deux rangées : le pochoir, puis les couleurs. */
.tags__tray {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  width: 100%;
  max-width: 32rem;
  height: 5.25rem;
  align-self: center;
}
.tags__row {
  display: flex;
  flex: 1;
  gap: 0.25rem;
  min-height: 0;
}
.tags__pick,
.tags__toggle,
.tags__cap {
  display: flex;
  align-items: center;
  border: 2px solid rgb(128 128 150 / 0.35);
  border-radius: 0.75rem;
  background: rgb(128 128 150 / 0.1);
  color: inherit;
  cursor: pointer;
}
.tags__pick {
  flex: 1;
  min-width: 0;
  gap: 0.5rem;
  padding: 0 0.5rem;
}
.tags__pick:disabled {
  cursor: default;
}
.tags__thumb {
  display: grid;
  flex: none;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  overflow: hidden;
}
.tags__pick small,
.tags__pick b {
  display: block;
  overflow: hidden;
  line-height: 1.1;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tags__pick small {
  font-size: 0.625rem;
  opacity: 0.7;
}
.tags__pick b {
  font-size: 0.8125rem;
}
.tags__toggle,
.tags__cap {
  flex: none;
  flex-direction: column;
  justify-content: center;
  gap: 0.125rem;
  min-width: 3.75rem;
  padding: 0 0.25rem;
  font-size: 0.6875rem;
  font-weight: 700;
}
.tags__toggle:disabled {
  cursor: default;
  opacity: 0.4;
}
.tags__cap i {
  display: block;
  border-radius: 9999px;
  background: currentcolor;
}
.tags__color {
  flex: 1;
  border: 3px solid rgb(128 128 150 / 0.35);
  border-radius: 0.75rem;
  cursor: pointer;
}
.tags__color[aria-pressed='true'] {
  border-color: #8b5cf6;
  box-shadow: inset 0 0 0 2px #fff;
}
.tags__bar > :deep(button) {
  min-height: 2.5rem;
}
/* Fenêtre très basse : l'affiche d'abord. L'en-tête et la consigne se posent
   sur les briques, de part et d'autre ; les jets passent en colonne. */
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
    z-index: 1;
    max-width: 96%;
    align-self: center;
    margin-top: -1.75rem;
    margin-bottom: 0.25rem;
    padding: 0 0.5rem;
    border-radius: 0.375rem;
    background: rgb(20 12 16 / 0.85);
    color: #fff;
    pointer-events: none;
  }
  .tags__tray {
    height: 5.125rem;
  }
  .tags__end {
    height: 8.125rem;
  }
}
:global(html.reduce-motion .tags__flash),
:global(html.reduce-motion .tags__can svg),
:global(html.reduce-motion .tags__guide.lift) {
  animation: none !important;
}
</style>
