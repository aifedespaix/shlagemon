<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { Howler } from 'howler'
import { VF_TAG_SLOWDOWN, VF_YARDS } from '~/data/villageF'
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
      ...VF_YARDS[props.mission],
      // chaque mur tagué ralentit la détection
      vigilance: 1 - (store.tags[props.mission] ?? 0) * VF_TAG_SLOWDOWN,
      // la douane retire ou ajoute des rondes
      extra: -(store.customs[props.mission] ?? 0),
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
  game?.dispose()
  keyboard.stop()
  audio.duckMusic(1)
})

const move = (dx: number, dz: number) => game?.move(dx, dz)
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
    </div>
    <div data-r="stage" class="raid__stage" :class="{ 'raid__stage--danger': danger }">
      <canvas data-r="canvas" :aria-label="t(`${k}.canvas`)" />
      <p class="raid__msg" aria-live="polite">
        <span v-if="failed || text">{{ failed ? t(`${k}.noWebgl`) : text }}</span>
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
      <div v-if="end" class="raid__end" :class="{ 'raid__end--lose': !end.won }" data-test="vf-raid-end">
        <b class="raid__title">{{ t(`${k}.${end.won ? 'won' : 'lost'}`) }}</b>
        <template v-if="end.won">
          <span class="raid__stars" :aria-label="t(`${k}.stars`, { n: end.stars })">{{ '★'.repeat(end.stars!) }}{{ '☆'.repeat(3 - end.stars!) }}</span>
          <span>{{ t(`${k}.back_at_base`, { name: heroName, n: end.time }) }}</span>
          <span>{{ end.ghost ? `★ ${t(`${k}.ghost`)}` : `☆ ${t(`${k}.spotted`)}` }}</span>
          <span>{{ end.sweep ? `★ ${t(`${k}.sweep`)}` : `☆ ${t(`${k}.someDown`, { n: end.down, total: end.total })}` }}</span>
        </template>
        <span v-else>{{ t(`${k}.caught.${end.reason}`) }}</span>
        <div class="flex flex-row-reverse flex-wrap justify-center gap-2">
          <UiButton size="lg" variant="plain" native-type="button" @click="game?.retry()">
            {{ t(`${k}.restart`) }}
          </UiButton>
          <LayoutVillageExit large class="raid__leave" data-test="vf-raid-back" @click="emit('back')" />
        </div>
      </div>
    </div>
    <div v-show="!end" class="raid__controls">
      <UiButton variant="outline" tone="neutral" native-type="button" class="min-h-12" @click="game?.retry()">
        {{ t(`${k}.restart`) }}
      </UiButton>
      <div class="raid__pad">
        <span />
        <button type="button" :aria-label="t(`${k}.up`)" @pointerdown="move(0, -1)" @click="onKey($event, () => move(0, -1))">
          ↑
        </button>
        <span />
        <button type="button" :aria-label="t(`${k}.left`)" @pointerdown="move(-1, 0)" @click="onKey($event, () => move(-1, 0))">
          ←
        </button>
        <button type="button" :aria-label="t(`${k}.down`)" @pointerdown="move(0, 1)" @click="onKey($event, () => move(0, 1))">
          ↓
        </button>
        <button type="button" :aria-label="t(`${k}.right`)" @pointerdown="move(1, 0)" @click="onKey($event, () => move(1, 0))">
          →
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
  border-radius: 9999px;
  background: #35d07f;
  color: #06281a;
  font-size: 1.625rem;
  pointer-events: none;
}
.raid__exit[hidden] {
  display: none;
}
.raid__leave {
  background: #f4f1ea;
  color: #1b1b2f;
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
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem;
  background: rgb(10 10 30 / 0.82);
  text-align: center;
}
.raid__end--lose {
  background: rgb(60 0 15 / 0.82);
}
.raid__title {
  font-size: 2rem;
  font-weight: 900;
}
.raid__stars {
  color: #fbbf24;
  font-size: 2rem;
  letter-spacing: 0.25rem;
}
.raid__controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0 0.25rem;
}
.raid__pad {
  display: grid;
  grid-template-columns: repeat(3, 3.25rem);
  grid-template-rows: repeat(2, 2.75rem);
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
/* fenêtre basse : la cour d'abord */
@container (max-height: 28rem) {
  .raid__pad {
    grid-template-rows: repeat(2, 2.5rem);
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
