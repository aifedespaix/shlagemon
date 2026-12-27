<script setup lang="ts">
/**
 * Une danse : les flèches descendent, on les frappe au bon moment. Au doigt, tout
 * le couloir est une touche ; au clavier, les flèches ou D F J K.
 */
import type { ClubLevel, ClubSummary, ClubTrack, Judgement } from '~/utils/rhythm'
import { formatExact } from '~/utils/formatCompact'
import { HAPTIC, vibrate } from '~/utils/haptics'
import { comboMultiplier, RhythmRun } from '~/utils/rhythm'

const props = defineProps<{
  track: ClubTrack
  level: ClubLevel
}>()
const emit = defineEmits<{ done: [summary: ClubSummary], quit: [] }>()

const { t, locale } = useI18n()
const bar = useBarStore()
const club = useNightclubStore()
const keyboard = useKeyboardCaptureStore()
const player = useClubPlayer()

/** Temps de chute d'une flèche, en ms. */
const APPROACH: Record<ClubLevel, number> = { easy: 1900, normal: 1600, hard: 1350 }
const COLORS = [
  '#ff3ea5',
  '#2ee6ff',
  '#a6ff3e',
  '#ffb02e',
]
const ICONS = [
  'i-carbon:arrow-left',
  'i-carbon:arrow-down',
  'i-carbon:arrow-up',
  'i-carbon:arrow-right',
]
const KEYS: Record<string, number> = {
  arrowleft: 0,
  arrowdown: 1,
  arrowup: 2,
  arrowright: 3,
  d: 0,
  f: 1,
  j: 2,
  k: 3,
}

const run = new RhythmRun(props.track.charts[props.level], props.level)
const root = ref<HTMLElement | null>(null)
const lanesEl = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const { width, height } = useElementSize(root)
const lanesSize = useElementSize(lanesEl)
/** Grand écran : la piste reste en fond et le couloir est au centre. */
const wide = computed(() => width.value > height.value * 1.1)

const state = ref<'loading' | 'playing' | 'paused' | 'error'>('loading')
const hud = reactive({
  score: 0,
  combo: 0,
  hype: run.hype,
  progress: 0,
  countdown: 0,
})
const feedback = ref<{ id: number, judgement: Judgement } | null>(null)
const down = reactive([0, 0, 0, 0])
const flashes = reactive([0, 0, 0, 0])
/** Doigts et touches posés : identifiant vers couloir. */
const pointers = new Map<number | string, number>()
let feedbackId = 0

function now() {
  return player.position() - club.offsetMs
}

function show(judgement: Judgement) {
  feedback.value = { id: ++feedbackId, judgement }
}

function sync() {
  hud.score = run.score
  hud.combo = run.combo
  hud.hype = Math.round(run.hype * 20) / 20
}

function press(source: number | string, lane: number) {
  if (state.value !== 'playing' || pointers.has(source))
    return
  pointers.set(source, lane)
  down[lane]++
  const hit = run.press(lane, now())
  if (!hit)
    return
  flashes[lane]++
  vibrate(HAPTIC.tick)
  show(hit.judgement)
  sync()
}

function release(source: number | string) {
  const lane = pointers.get(source)
  if (lane === undefined)
    return
  pointers.delete(source)
  down[lane] = Math.max(0, down[lane] - 1)
  // Un autre doigt tient encore ce couloir : la tenue continue.
  if (down[lane])
    return
  const judgement = state.value === 'playing'
    ? run.release(lane, now())
    : null
  if (judgement) {
    show(judgement)
    sync()
  }
}

function onPointerDown(event: PointerEvent) {
  const rect = lanesEl.value!.getBoundingClientRect()
  const lane = Math.min(3, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * 4)))
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  press(event.pointerId, lane)
}

useEventListener('keydown', (event) => {
  const key = event.key.toLowerCase()
  if (key === 'escape' && state.value === 'playing') {
    event.preventDefault()
    pause()
    return
  }
  const lane = KEYS[key]
  if (lane === undefined || event.ctrlKey || event.metaKey || event.altKey)
    return
  event.preventDefault()
  if (!event.repeat)
    press(key, lane)
}, { capture: true })
useEventListener('keyup', event => release(event.key.toLowerCase()))

async function start(from = 0, lead = 1800) {
  try {
    await player.play(props.track.url, from, lead)
    state.value = 'playing'
  }
  catch (error) {
    console.error('[nightclub] audio', error)
    state.value = 'error'
  }
}

let pausedAt = 0
function pause() {
  if (state.value !== 'playing')
    return
  pausedAt = Math.max(0, player.position())
  state.value = 'paused'
  player.stop()
  for (const source of [
    ...pointers.keys(),
  ])
    release(source)
}

function resume() {
  state.value = 'loading'
  start(Math.max(0, pausedAt - 1500), 800)
}

// La confirmation de sortie s'ouvre : on n'affiche pas des flèches qui filent derrière.
const villageExit = useVillageExitStore()
watch(() => !!villageExit.pending, (asking) => {
  if (asking)
    pause()
})

const visibility = useDocumentVisibility()
watch(visibility, (value) => {
  if (value === 'hidden')
    pause()
})

function arrow(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, lane: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate([0, -Math.PI / 2, Math.PI / 2, Math.PI][lane])
  const s = size / 2
  ctx.beginPath()
  ctx.moveTo(-s, 0)
  ctx.lineTo(-s * 0.05, -s * 0.92)
  ctx.lineTo(-s * 0.05, -s * 0.42)
  ctx.lineTo(s * 0.9, -s * 0.42)
  ctx.lineTo(s * 0.9, s * 0.42)
  ctx.lineTo(-s * 0.05, s * 0.42)
  ctx.lineTo(-s * 0.05, s * 0.92)
  ctx.closePath()
  ctx.restore()
}

function draw(time: number) {
  const el = canvas.value
  const ctx = el?.getContext('2d')
  const w = lanesSize.width.value
  const h = lanesSize.height.value
  if (!el || !ctx || !w || !h)
    return
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
    el.width = Math.round(w * ratio)
    el.height = Math.round(h * ratio)
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const lane = w / 4
  const size = Math.min(lane * 0.74, 62)
  const hitY = h - size * 0.9
  const approach = APPROACH[props.level]
  const speed = hitY / approach
  const y = (at: number) => hitY - (at - time) * speed
  const beatMs = 60000 / props.track.bpm
  const pulse = time > 0
    ? Math.max(0, 1 - (time % beatMs) / (beatMs * 0.5))
    : 0
  // Verres dans le sang : les flèches tanguent.
  const sway = (i: number) => bar.drunkLevel
    ? Math.sin(time / 320 + i) * bar.drunkLevel * 3.5
    : 0

  for (let i = 0; i < 4; i++) {
    const cx = lane * (i + 0.5)
    if (down[i]) {
      const glow = ctx.createLinearGradient(0, hitY, 0, h * 0.35)
      glow.addColorStop(0, `${COLORS[i]}66`)
      glow.addColorStop(1, `${COLORS[i]}00`)
      ctx.fillStyle = glow
      ctx.fillRect(lane * i + 2, h * 0.35, lane - 4, hitY - h * 0.35 + size)
    }
    // Cible.
    arrow(ctx, cx + sway(i), hitY, size * (1 + pulse * 0.07 - (down[i]
      ? 0.1
      : 0)), i)
    ctx.lineWidth = 3
    ctx.strokeStyle = down[i]
      ? '#fff'
      : `${COLORS[i]}bb`
    ctx.stroke()
  }

  for (let n = run.cursor; n < run.notes.length; n++) {
    const note = run.notes[n]
    if (note.time - time > approach)
      break
    if (note.state === 'hit')
      continue
    const cx = lane * (note.lane + 0.5) + sway(note.lane)
    const head = note.state === 'held'
      ? hitY
      : y(note.time)
    if (note.hold) {
      const tail = y(note.time + note.hold)
      ctx.globalAlpha = note.state === 'missed'
        ? 0.25
        : 0.75
      ctx.fillStyle = COLORS[note.lane]
      ctx.beginPath()
      ctx.roundRect(cx - size * 0.2, tail, size * 0.4, Math.max(0, head - tail), size * 0.2)
      ctx.fill()
    }
    ctx.globalAlpha = note.state === 'missed'
      ? 0.3
      : 1
    arrow(ctx, cx, head, size, note.lane)
    ctx.fillStyle = COLORS[note.lane]
    ctx.fill()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = '#fff'
    ctx.stroke()
    ctx.globalAlpha = 1
  }
}

useRafFn(() => {
  if (state.value !== 'playing')
    return
  const time = now()
  const passed = run.update(time)
  if (passed) {
    show(passed)
    sync()
  }
  hud.progress = Math.min(1, Math.max(0, time / props.track.duration))
  hud.countdown = time < 0
    ? Math.ceil(-time / 600)
    : 0
  draw(time)
  if (player.position() >= props.track.duration - 200) {
    state.value = 'loading'
    player.stop()
    emit('done', run.summary())
  }
})

const sceneHype = computed(() => hud.hype)
/** Tous les 25 coups enchaînés, la salle explose. */
const cheer = computed(() => Math.floor(hud.combo / 25))
const multiplier = computed(() => comboMultiplier(hud.combo))
const drinkFeedback = ref(false)

const drinkSound = useDrinkSound()

function drink() {
  if (bar.takeDrink()) {
    drinkSound()
    drinkFeedback.value = true
    useTimeoutFn(() => drinkFeedback.value = false, 700)
  }
}

onMounted(() => {
  keyboard.start()
  start()
})
onBeforeUnmount(() => keyboard.stop())
</script>

<template>
  <div ref="root" class="club-game" :class="wide ? 'is-wide' : ''">
    <NightclubScene :record="props.track.id" class="stage" :bpm="track.bpm" :hue="track.hue" :hype="sceneHype" :paused="state !== 'playing'" :split="wide" :cheer="cheer" />

    <div class="hud">
      <button type="button" class="hud-btn" :aria-label="t('components.nightclub.Game.pause')" @click="pause">
        <span class="i-carbon:pause-filled" aria-hidden="true" />
      </button>
      <div class="hud-score">
        <b>{{ formatExact(hud.score, locale) }}</b>
        <span class="meter" :aria-label="t('components.nightclub.Game.hype')">
          <i :style="{ transform: `scaleX(${hud.hype})` }" />
        </span>
      </div>
      <button
        type="button"
        class="hud-btn drink"
        :class="{ 'is-drunk': drinkFeedback }"
        :disabled="!bar.canAffordClubDrink"
        :aria-label="t('components.nightclub.Game.drink', { price: bar.clubDrinkPrice })"
        @click="drink"
      >
        <span class="i-game-icons:beer-stein" aria-hidden="true" />
        <small v-if="bar.drunkLevel">{{ bar.drunkLevel }}</small>
      </button>
      <i class="progress" :style="{ transform: `scaleX(${hud.progress})` }" />
    </div>

    <div
      ref="lanesEl"
      class="lanes"
      role="application"
      :aria-label="t('components.nightclub.Game.lanes')"
      @pointerdown.prevent="onPointerDown"
      @pointerup="release($event.pointerId)"
      @pointercancel="release($event.pointerId)"
      @lostpointercapture="release($event.pointerId)"
      @contextmenu.prevent
    >
      <canvas ref="canvas" />
      <div class="pads" aria-hidden="true">
        <span v-for="i in 4" :key="i" class="pad" :class="{ 'is-down': down[i - 1] }" :style="{ '--c': COLORS[i - 1] }">
          <i v-if="flashes[i - 1]" :key="flashes[i - 1]" class="burst" />
          <span :class="ICONS[i - 1]" />
        </span>
      </div>
      <div class="calls" aria-live="off">
        <p v-if="feedback" :key="feedback.id" class="call" :class="feedback.judgement">
          {{ t(`components.nightclub.Game.judgement.${feedback.judgement}`) }}
        </p>
        <p v-if="hud.combo > 4" class="combo">
          <b :key="hud.combo">{{ hud.combo }}</b>
          <small>{{ t('components.nightclub.Game.combo') }}<template v-if="multiplier > 1"> ×{{ multiplier }}</template></small>
        </p>
      </div>
      <p v-if="hud.countdown && state === 'playing'" :key="hud.countdown" class="countdown">
        {{ hud.countdown }}
      </p>
    </div>

    <div v-if="state !== 'playing'" class="veil">
      <p v-if="state === 'loading'" class="text-lg font-bold">
        {{ t('components.nightclub.Game.loading') }}
      </p>
      <template v-else-if="state === 'error'">
        <p>{{ t('components.nightclub.Game.error') }}</p>
        <UiButton size="lg" @click="state = 'loading'; start()">
          {{ t('components.nightclub.Game.retry') }}
        </UiButton>
        <UiButton variant="tonal" tone="neutral" size="lg" @click="emit('quit')">
          {{ t('components.nightclub.Game.quit') }}
        </UiButton>
      </template>
      <template v-else>
        <p class="text-2xl font-black">
          {{ t('components.nightclub.Game.paused') }}
        </p>
        <UiButton variant="plain" size="lg" class="min-w-48" @click="resume">
          {{ t('components.nightclub.Game.resume') }}
        </UiButton>
        <UiButton variant="tonal" tone="neutral" size="lg" class="min-w-48" @click="emit('quit')">
          {{ t('components.nightclub.Game.quit') }}
        </UiButton>
      </template>
    </div>
  </div>
</template>

<style scoped>
.club-game {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border-radius: 0.75rem;
  background: #0b0616;
  color: #fff;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.stage {
  flex: 0 0 40%;
  min-height: 7rem;
}
.is-wide .stage {
  position: absolute;
  inset: 0;
}
.hud {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem;
}
.hud-btn {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 0.75rem;
  background: #000a;
  border: 1px solid #fff3;
  font-size: 1.25rem;
  cursor: pointer;
}
.hud-btn:disabled {
  opacity: 0.4;
}
.hud-btn small {
  position: absolute;
  right: -2px;
  bottom: -2px;
  min-width: 1.1rem;
  border-radius: 1rem;
  background: #ffb02e;
  color: #000;
  font-size: 0.7rem;
  font-weight: 900;
}
.drink.is-drunk {
  animation: gulp 0.7s ease-out;
}
@keyframes gulp {
  30% {
    transform: scale(1.35) rotate(-25deg);
  }
}
.hud-score {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 0.15rem 0.75rem 0.35rem;
  border-radius: 0.75rem;
  background: #000a;
  font-variant-numeric: tabular-nums;
}
.meter {
  display: block;
  width: 6rem;
  height: 5px;
  overflow: hidden;
  border-radius: 3px;
  background: #fff2;
}
.meter i,
.progress {
  display: block;
  height: 100%;
  transform-origin: left;
}
.meter i {
  background: linear-gradient(90deg, #2ee6ff, #ff3ea5, #ffb02e);
  transition: transform 0.2s;
}
.progress {
  position: absolute;
  inset: 0 0 auto;
  height: 3px;
  background: #fff;
  opacity: 0.6;
}
.lanes {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  touch-action: none;
  cursor: pointer;
  background:
    repeating-linear-gradient(90deg, transparent 0 calc(25% - 1px), #ffffff1a calc(25% - 1px) 25%),
    linear-gradient(#0b0616e6, #150a26);
  border-top: 2px solid #ff3ea5;
}
.is-wide .lanes {
  width: min(26rem, 48%);
  margin-inline: auto;
  border-top: 0;
  border-inline: 2px solid #ff3ea5;
  background: repeating-linear-gradient(90deg, transparent 0 calc(25% - 1px), #ffffff1a calc(25% - 1px) 25%), #0b0616d9;
}
.lanes canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
/* Repères sous les cibles : le doigt se pose n'importe où dans le couloir. */
.pads {
  position: absolute;
  inset: auto 0 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  pointer-events: none;
}
.pad {
  position: relative;
  display: flex;
  justify-content: center;
  height: 0.4rem;
  margin: 0 3px 3px;
  border-radius: 0.25rem;
  background: var(--c);
  opacity: 0.55;
}
.pad > span {
  display: none;
}
.pad.is-down {
  opacity: 1;
  box-shadow: 0 0 18px var(--c);
}
.burst {
  position: absolute;
  bottom: 1rem;
  left: 50%;
  width: 4rem;
  height: 4rem;
  margin-left: -2rem;
  border-radius: 50%;
  border: 4px solid var(--c);
  opacity: 0;
  animation: burst 0.3s ease-out;
}
@keyframes burst {
  from {
    opacity: 1;
    transform: scale(0.5);
  }
  to {
    opacity: 0;
    transform: scale(1.6);
  }
}
.calls {
  position: absolute;
  inset: 22% 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  text-shadow: 0 2px 6px #000;
}
.call {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 900;
  font-style: italic;
  animation: call 0.45s ease-out forwards;
}
.call.perfect {
  color: #ffe45c;
}
.call.good {
  color: #a6ff3e;
}
.call.ok {
  color: #2ee6ff;
}
.call.miss {
  color: #ff6b6b;
}
@keyframes call {
  0% {
    transform: scale(1.5);
  }
  30% {
    transform: scale(1);
  }
  100% {
    opacity: 0.35;
  }
}
.combo {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin: 0;
  line-height: 1;
  opacity: 0.85;
}
.combo b {
  font-size: 2.6rem;
  animation: pop 0.18s ease-out;
}
@keyframes pop {
  from {
    transform: scale(1.3);
  }
}
.countdown {
  position: absolute;
  inset: 40% 0 auto;
  margin: 0;
  text-align: center;
  font-size: 4rem;
  font-weight: 900;
  pointer-events: none;
  animation: pop 0.3s ease-out;
}
.veil {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 1rem;
  background: #000b;
  text-align: center;
}
</style>

<style scoped>
/* Pendant la danse, l'enseigne descend sous le bouton pause. */
.club-game:not(.is-wide) .stage :deep(.neon) {
  top: 27%;
}
</style>
