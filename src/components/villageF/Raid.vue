<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { Howler } from 'howler'
import { VF_TAG_SLOWDOWN, vfYard } from '~/data/villageF'
import { mountRaid } from '~/utils/villageF/raid/game'
import { createRaidSound } from '~/utils/villageF/raid/sound'

/**
 * L'infiltration : traverser la cour des fachos sans se faire repérer. La
 * réussite libère la zone ; on peut la rejouer pour gagner plus d'étoiles.
 */
const props = defineProps<{ mission: VfMissionId }>()
const emit = defineEmits<{ (e: 'back'): void }>()

interface Bonus { kind: 'cape' | 'flash' | 'iem', color: string, left: number }
interface End { won: boolean, reason?: 'guard' | 'light', time?: number, ghost?: boolean, sweep?: boolean, down?: number, total?: number, stars?: number }

const k = 'components.villageF.Raid'
const { t } = useI18n()
const store = useVillageFStore()
const audio = useAudioStore()
const keyboard = useKeyboardCaptureStore()
const paused = inject('vf-paused', ref(false))
const dex = useShlagedexStore()
const coarse = useMediaQuery('(pointer: coarse)')

const root = ref<HTMLElement>()
const detect = ref(0)
const danger = ref(false)
const canStrike = ref(false)
const bag = ref<Bonus[]>([])
const info = ref({ guards: 0, lights: 0 })
const end = ref<End | null>(null)
const message = ref<{ key: string, n?: number } | null>(null)
const failed = ref(false)
/** La consigne, le temps de regarder les rondes ; une zone déjà libérée s'en passe. */
const intro = ref(!store.free(props.mission))
const town = computed(() => t(`components.panel.VillageF.tab.${props.mission}`))
/** On voit le héros franchir la porte avant que la pancarte ne tombe. */
const WIN_MS = 550
let winTimer: ReturnType<typeof setTimeout> | undefined

let game: ReturnType<typeof mountRaid> | null = null

const hero = computed(() => dex.activeShlagemon?.base.id ?? 'carapouffe')
const heroName = computed(() => t(dex.activeShlagemon?.base.name ?? ''))
const text = computed(() => {
  const m = message.value
  if (!m)
    return ''
  if (m.key === 'start')
    return t(`${k}.msg.${coarse.value ? 'startTouch' : 'startKeys'}`)
  return t(`${k}.msg.${m.key}`, { n: m.n })
})

/**
 * La cour a sa propre musique, celle du village se tait dessous. Une fois la
 * partie finie et son jingle passé, le village revient en sourdine.
 */
const own = ref(true)
const calm = useTimeoutFn(() => (own.value = false), 1200, { immediate: false })

function start() {
  const sound = Howler.ctx && Howler.masterGain
    ? createRaidSound(Howler.ctx, Howler.masterGain, audio.allows('village')
        ? audio.sfxVolume
        : 0, audio.isMusicEnabled ? audio.musicVolume : 0)
    : null
  try {
    game = mountRaid(root.value!, {
      ...vfYard(props.mission, store.falls[props.mission]),
      // chaque mur tagué ralentit la détection
      vigilance: 1 - (store.tags[props.mission] ?? 0) * VF_TAG_SLOWDOWN,
      // la douane retire ou ajoute des rondes
      extra: -(store.customs[props.mission] ?? 0),
      // la flèche de la porte se range sous le message, quand il y en a un
      topMargin: () => text.value && !intro.value
        ? 74
        : 28,
      sprite: `/shlagemons/${hero.value}/${hero.value}.webp`,
      sound,
      onInfo: (value: { guards: number, lights: number }) => (info.value = value),
      onMessage: (key: string | null, params?: { n?: number }) => (message.value = key
        ? { key, ...params }
        : null),
      onBag: (list: Bonus[]) => (bag.value = list),
      onDetect: (value: number, hot: boolean) => {
        detect.value = value
        danger.value = hot
      },
      onStrike: (value: boolean) => (canStrike.value = value),
      onEnd: (value: End | null) => {
        clearTimeout(winTimer)
        if (value?.won)
          winTimer = setTimeout(() => (end.value = value), WIN_MS)
        else
          end.value = value
        calm.stop()
        if (value)
          calm.start()
        else
          own.value = true
        if (value?.won)
          store.winRaid(props.mission, value.stars!)
      },
    })
  }
  catch (error) {
    // Sans WebGL, la cour ne peut pas s'afficher : on le dit au lieu d'un écran vide.
    console.error('[VillageF] raid failed', error)
    sound?.close()
    failed.value = true
  }
}

onMounted(start)
watch([paused, own, failed], ([hold, mine, broken]) => {
  game?.pause(hold)
  // Un dialogue ou la carte devant : la musique de cet écran-là s'entend en entier.
  audio.duckMusic(hold || broken
    ? 1
    : mine ? 0 : 0.5)
  // Les touches de marche (Z, Q, S, D) ne doivent pas replier les panneaux du jeu.
  if (hold || broken)
    keyboard.stop()
  else
    keyboard.start()
}, { immediate: true })
// En capture : Échap qui ferme la carte ne doit pas quitter aussi le raid derrière elle.
useEventListener('keydown', (event: KeyboardEvent) => {
  if (event.key !== 'Escape' || paused.value || failed.value || document.querySelector('dialog[open]'))
    return
  event.preventDefault()
  emit('back')
}, { capture: true })
onBeforeUnmount(() => {
  clearTimeout(winTimer)
  game?.dispose()
  keyboard.stop()
  audio.duckMusic(1)
})

const move = (dx: number, dz: number) => game?.move(dx, dz)
function go() {
  intro.value = false
  audio.playSynthSfx('vfTap')
}
function retry() {
  intro.value = false
  game?.retry()
}
// La première flèche vaut « Y aller » : le clavier ne bute pas sur la pancarte.
useEventListener('keydown', (event: KeyboardEvent) => {
  if (intro.value && !paused.value && /^(?:Arrow|[zqsdwa]$)/.test(event.key))
    intro.value = false
})
const PAD = [
  ['left', -1, 0, '←'],
  ['down', 0, 1, '↓'],
  ['up', 0, -1, '↑'],
  ['right', 1, 0, '→'],
] as const
/** Les boutons répondent dès l'appui ; `click` ne sert qu'au clavier. */
const onKey = (event: MouseEvent, action: () => void) => event.detail === 0 && action()
</script>

<template>
  <div ref="root" class="raid">
    <div class="raid__hud">
      <div class="raid__detect">
        <b>{{ t(`${k}.detection`) }}</b>
        <div class="raid__meter" role="meter" :aria-label="t(`${k}.detection`)" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="detect">
          <i :style="{ width: `${detect}%` }" :class="{ 'raid__meter--hot': detect > 55 }" />
        </div>
      </div>
      <span class="raid__info">{{ t(`${k}.info`, { n: info.guards }) }}</span>
      <button v-tooltip="t(`${k}.restart`)" type="button" class="raid__again" :class="{ invisible: end || intro }" :aria-label="t(`${k}.restart`)" @click="retry">
        <span class="i-carbon:restart" aria-hidden="true" />
      </button>
    </div>
    <div data-r="stage" class="raid__stage" :class="{ 'raid__stage--danger': danger }">
      <canvas data-r="canvas" :aria-label="t(`${k}.canvas`)" />
      <p class="raid__msg" aria-live="polite">
        <span v-if="failed || (text && !intro && !end)">{{ failed ? t(`${k}.noWebgl`) : text }}</span>
      </p>
      <div data-r="exit" class="raid__exit" hidden aria-hidden="true">
        <span class="i-mdi:arrow-right-bold" />
      </div>
      <div class="raid__bag" aria-live="polite">
        <span v-for="b in bag" :key="b.kind" :style="{ borderColor: b.color }">{{ t(`${k}.bonus.${b.kind}`) }} {{ b.left }} s</span>
      </div>
      <button v-show="canStrike && !end" type="button" class="raid__strike" @pointerdown="game?.strike()" @click="onKey($event, () => game?.strike())">
        {{ t(`${k}.strike`) }} <kbd v-if="!coarse">{{ t(`${k}.space`) }}</kbd>
      </button>
      <div data-r="stick" class="raid__stick" hidden aria-hidden="true">
        <i>▲</i><i>▼</i><i>◀</i><i>▶</i><b />
      </div>
      <div v-if="intro && !failed" class="raid__end raid__end--intro" data-test="vf-raid-intro">
        <VillageFNotice :title="t(`${k}.intro.title`, { town })">
          <ul class="raid__rules">
            <li v-for="rule in ['door', 'light', 'back']" :key="rule">
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <g stroke="#15131c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
                  <template v-if="rule === 'door'">
                    <path d="M4 44V14h40v30z" fill="#7a2f4a" />
                    <path d="M14 44V12h20v32z" fill="#35d07f" />
                    <path d="M24 38V22m-6 6l6-7 6 7" fill="none" stroke="#06281a" stroke-width="4" />
                  </template>
                  <template v-else-if="rule === 'light'">
                    <path d="M14 20L46 6v36L14 28z" fill="#ffd76a" />
                    <circle cx="12" cy="18" r="7" fill="#f0b890" />
                    <path d="M4 15q8-9 16 0zM4 44V30q8-8 16 0v14z" fill="#4a4fa8" />
                  </template>
                  <template v-else>
                    <path d="M4 42h40" />
                    <path d="M8 40q-4-12 6-12h20q8 0 8 12z" fill="#4a4fa8" />
                    <circle cx="12" cy="30" r="8" fill="#f0b890" />
                    <path d="M9 29l4 3m0-3l-4 3" />
                    <path d="M14 16l2-7 5 4 5-8 3 8 7-3-2 8z" fill="#ffd23f" />
                  </template>
                </g>
              </svg>
              <span>{{ t(`${k}.intro.${rule}`) }}</span>
            </li>
          </ul>
          <template #actions>
            <UiButton size="lg" variant="plain" tone="boss" native-type="button" data-test="vf-raid-go" @click="go">
              {{ t(`${k}.intro.go`) }}
            </UiButton>
          </template>
        </VillageFNotice>
      </div>
      <div v-if="end" class="raid__end" data-test="vf-raid-end">
        <VillageFNotice
          :title="t(`${k}.${end.won ? (store.practice ? 'practiced' : 'won') : 'lost'}`)"
          :mark="end.won ? 'yes' : 'no'"
          :stars="end.won ? end.stars : undefined"
          :stars-label="t(`${k}.stars`, { n: end.stars ?? 0 })"
        >
          <template v-if="end.won">
            <span>{{ t(`${k}.back_at_base`, { name: heroName, n: end.time }) }}</span>
            <span class="raid__why">
              <span :class="{ 'is-on': end.ghost }">{{ end.ghost ? `★ ${t(`${k}.ghost`)}` : `☆ ${t(`${k}.spotted`)}` }}</span>
              <span :class="{ 'is-on': end.sweep }">{{ end.sweep ? `★ ${t(`${k}.sweep`)}` : `☆ ${t(`${k}.someDown`, { n: end.down, total: end.total })}` }}</span>
            </span>
          </template>
          <span v-else>{{ t(`${k}.caught.${end.reason}`) }}</span>
          <template #actions>
            <!-- Gagné, un seul geste : terminer. Repéré, on y retourne. -->
            <UiButton
              v-if="end.won"
              variant="plain"
              tone="ok"
              size="lg"
              native-type="button"
              data-test="vf-raid-back"
              @click="emit('back')"
            >
              <span class="i-carbon:checkmark" aria-hidden="true" />
              {{ t(`${k}.finish`) }}
            </UiButton>
            <template v-else>
              <UiButton variant="outline" native-type="button" class="raid__second" data-test="vf-raid-back" @click="emit('back')">
                <span class="i-carbon:arrow-left" aria-hidden="true" />
                {{ t('components.layout.VillageExit.label') }}
              </UiButton>
              <UiButton variant="plain" native-type="button" @click="retry">
                {{ t(`${k}.restart`) }}
              </UiButton>
            </template>
          </template>
        </VillageFNotice>
      </div>
    </div>
    <!-- Au clavier, pas de croix : toute la place va à la cour. -->
    <div v-if="coarse" v-show="!end && !intro" class="raid__controls">
      <div class="raid__pad">
        <button
          v-for="[name, dx, dz, sign] in PAD"
          :key="name"
          type="button"
          :style="{ gridArea: name }"
          :aria-label="t(`${k}.${name}`)"
          @pointerdown="move(dx, dz)"
          @click="onKey($event, () => move(dx, dz))"
        >
          {{ sign }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.raid {
  container-type: size;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
  min-height: 0;
  user-select: none;
  touch-action: none;
}
.raid__hud {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.5rem 0;
  font-size: 0.75rem;
}
.raid__detect {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 0.5rem;
}
.raid__meter {
  flex: 1;
  height: 0.875rem;
  overflow: hidden;
  border-radius: 9999px;
  background: rgb(100 100 140 / 0.3);
}
.raid__meter i {
  display: block;
  height: 100%;
  background: #f59e0b;
}
.raid__meter i.raid__meter--hot {
  background: #e11d48;
}
.raid__info {
  white-space: nowrap;
  opacity: 0.8;
}
.raid__stage {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border-radius: 0.75rem;
  background: #17173f;
  color: #fff;
}
.raid__stage canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}
.raid__stage--danger::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  box-shadow: inset 0 0 60px 14px #ff2d55;
  animation: raid-pulse 0.45s ease-in-out infinite alternate;
}
@keyframes raid-pulse {
  from {
    opacity: 0.35;
  }
}
.raid__msg {
  position: absolute;
  top: 0.5rem;
  right: 0.75rem;
  left: 0.75rem;
  margin: 0;
  text-align: center;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.3;
  pointer-events: none;
}
.raid__msg span {
  display: inline-block;
  padding: 0.375rem 0.75rem;
  border-radius: 0.625rem;
  background: rgb(10 10 30 / 0.88);
}
.raid__exit {
  position: absolute;
  top: -1.25rem;
  left: -1.25rem;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border: 3px solid #15131c;
  border-radius: 9999px;
  background: #35d07f;
  color: #06281a;
  font-size: 1.625rem;
  pointer-events: none;
}
.raid__exit[hidden] {
  display: none;
}
.raid__bag {
  position: absolute;
  top: 4.25rem;
  right: 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  pointer-events: none;
}
.raid__bag span {
  padding: 0.25rem 0.5rem;
  border: 2px solid;
  border-radius: 0.625rem;
  background: rgb(15 15 40 / 0.85);
  font-size: 0.75rem;
  font-weight: 700;
}
.raid__strike {
  position: absolute;
  right: 0.75rem;
  bottom: 0.75rem;
  min-width: 6rem;
  min-height: 3.5rem;
  padding: 0 1rem;
  border: 0;
  border-radius: 9999px;
  background: #e11d48;
  box-shadow: 0 0 0 3px #fff;
  color: #fff;
  font-weight: 800;
  cursor: pointer;
}
kbd {
  margin-left: 0.5rem;
  padding: 0 0.375rem;
  border: 2px solid #fff;
  border-bottom-width: 4px;
  border-radius: 0.375rem;
  font: 700 0.75rem system-ui;
}
.raid__stick {
  position: absolute;
  top: -66px;
  left: -66px;
  width: 132px;
  height: 132px;
  pointer-events: none;
}
.raid__stick[hidden] {
  display: none;
}
.raid__stick i,
.raid__stick b {
  position: absolute;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  background: rgb(255 255 255 / 0.18);
  font-style: normal;
}
.raid__stick b {
  top: 44px;
  left: 44px;
}
.raid__stick i:nth-child(1) {
  top: 0;
  left: 44px;
  border-radius: 12px 12px 0 0;
}
.raid__stick i:nth-child(2) {
  top: 88px;
  left: 44px;
  border-radius: 0 0 12px 12px;
}
.raid__stick i:nth-child(3) {
  top: 44px;
  left: 0;
  border-radius: 12px 0 0 12px;
}
.raid__stick i:nth-child(4) {
  top: 44px;
  left: 88px;
  border-radius: 0 12px 12px 0;
}
.raid__stick[data-d='0,-1'] i:nth-child(1),
.raid__stick[data-d='0,1'] i:nth-child(2),
.raid__stick[data-d='-1,0'] i:nth-child(3),
.raid__stick[data-d='1,0'] i:nth-child(4) {
  background: #fbbf24;
  color: #221a00;
}
.raid__end {
  container-type: size;
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  background: rgb(10 10 30 / 0.55);
}
/* Les rondes continuent derrière la consigne : on peut déjà les étudier. */
.raid__end--intro {
  background: rgb(10 10 30 / 0.35);
}
.raid__rules {
  display: grid;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-weight: 600;
  text-align: left;
}
.raid__rules li {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}
.raid__rules svg {
  flex: none;
  width: 2.5rem;
  height: 2.5rem;
}
.raid__why {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0 0.875rem;
  font-weight: 600;
  opacity: 0.8;
}
.raid__why .is-on {
  color: #b45309;
  opacity: 1;
}
.raid__end .raid__second {
  border: 2px solid currentcolor;
  color: #15131c;
}
:global(html.dark .raid__end .raid__why .is-on) {
  color: #fbbf24;
}
:global(html.dark .raid__end .raid__second) {
  color: #f4efe2;
}
/* Les dessins des consignes sont tracés à l'encre : ils gardent leur papier. */
:global(html.dark .raid__rules svg) {
  border-radius: 0.5rem;
  background: #cfc7b4;
}
.raid__again {
  display: grid;
  flex: none;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  margin: -0.25rem -0.25rem -0.25rem 0;
  border: 0;
  border-radius: 0.625rem;
  background: rgb(128 128 150 / 0.18);
  color: inherit;
  font-size: 1.125rem;
  cursor: pointer;
}
.raid__controls {
  display: flex;
  justify-content: center;
}
.raid__pad {
  display: grid;
  grid-template:
    '. up .' 2.75rem
    'left down right' 2.75rem / 4rem 4rem 4rem;
  gap: 0.25rem;
}
.raid__pad button {
  border: 0;
  border-radius: 0.75rem;
  background: #2f2c66;
  color: #fff;
  font-size: 1.125rem;
  font-weight: 700;
  cursor: pointer;
}
/* fenêtre basse : la cour d'abord, les flèches sur une ligne */
@container (max-height: 28rem) {
  .raid__controls {
    justify-content: stretch;
  }
  .raid__pad {
    width: 100%;
    grid-template: 'left down up right' 2.75rem / 1fr 1fr 1fr 1fr;
  }
}
@container (max-height: 21rem) {
  .raid__rules {
    gap: 0.125rem;
  }
  .raid__rules svg {
    width: 1.875rem;
    height: 1.875rem;
  }
}
.raid :deep(.shake) {
  animation: raid-shake 0.3s;
}
.raid :deep(.caught) {
  animation: raid-caught 0.6s;
}
.raid :deep(.flash) {
  animation: raid-flash 0.5s;
}
@keyframes raid-shake {
  25% {
    transform: translateX(-5px) skewX(1deg);
  }
  75% {
    transform: translateX(5px) skewX(-1deg);
  }
}
@keyframes raid-caught {
  25% {
    filter: brightness(1.6) saturate(2.5);
    transform: scale(1.04) skewY(2.5deg);
  }
  55% {
    transform: scale(0.97) skewY(-2.5deg);
  }
}
@keyframes raid-flash {
  20% {
    filter: brightness(2.6) contrast(0.6);
  }
}
:global(html.reduce-motion .raid canvas),
:global(html.reduce-motion .raid__stage::after) {
  animation: none !important;
}
</style>
