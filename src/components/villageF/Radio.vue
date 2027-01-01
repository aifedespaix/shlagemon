<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { Howler } from 'howler'
import { createRadioSound } from '~/utils/villageF/radioSound'

/**
 * La radio des fachos : une onde à reproduire. La longueur suit le doigt à
 * l'horizontale, la hauteur à la verticale ; le message se décode tant que les
 * deux ondes se superposent.
 */
const props = defineProps<{ mission: VfMissionId | 'signal' }>()
const emit = defineEmits<{ (e: 'back'): void }>()

type Wave = [length: number, height: number]

const k = 'components.villageF.Radio'
const { t } = useI18n()
const store = useVillageFStore()
const audio = useAudioStore()
const paused = inject('vf-paused', ref(false))

/** Difficulté de chaque émission. */
const SETUPS: Record<VfMissionId | 'signal', { time: number, drift: number, decoys: number, faint: boolean, jam: boolean, pitch: number }> = {
  // Le signal des résistants : une seule onde, sans piège.
  signal: {
    time: 60,
    drift: 8,
    decoys: 0,
    faint: false,
    jam: false,
    pitch: 140,
  },
  paume: {
    time: 50,
    drift: 14,
    decoys: 1,
    faint: false,
    jam: false,
    pitch: 112,
  },
  boule: {
    time: 60,
    drift: 18,
    decoys: 2,
    faint: true,
    jam: true,
    pitch: 84,
  },
  veaux: {
    time: 55,
    drift: 12,
    decoys: 1,
    faint: false,
    jam: false,
    pitch: 125,
  },
  caca: {
    time: 55,
    drift: 16,
    decoys: 2,
    faint: false,
    jam: true,
    pitch: 98,
  },
  cassos: {
    time: 60,
    drift: 18,
    decoys: 2,
    faint: true,
    jam: false,
    pitch: 92,
  },
  clito: {
    time: 60,
    drift: 20,
    decoys: 3,
    faint: true,
    jam: true,
    pitch: 78,
  },
  giga: {
    time: 70,
    drift: 22,
    decoys: 3,
    faint: true,
    jam: true,
    pitch: 64,
  },
}
const setup = SETUPS[props.mission]

const canvas = ref<HTMLCanvasElement | null>(null)
const phase = ref<'play' | 'won' | 'lost'>('play')
const done = ref(0)
const left = ref(setup.time)
const stars = ref(0)
const message = ref('')
const tape = ref('')
const status = ref('')
const tone = ref<'far' | 'near' | 'good' | 'ad'>('far')
const held = ref(false)
/** Position des deux boutons : longueur et hauteur de l'onde visée. */
const dial = ref<Wave>([0.5, 0.5])

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const between = (a: number, b: number) => a + Math.random() * (b - a)
const gap = (a: Wave, b: Wave) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Une onde au hasard, loin de celles qu'on lui donne. */
function place(avoid: Wave[]): Wave {
  let wave: Wave = [0.5, 0.5]
  for (let i = 0; i < 200; i++) {
    wave = [
      between(0.08, 0.92),
      between(0.08, 0.92),
    ]
    if (avoid.every(a => gap(a, wave) >= 0.35))
      break
  }
  return wave
}

let time = 0
let jam = 0
let nextJam = 0
let base: Wave = [0.5, 0.5]
let station: Wave = [0.5, 0.5]
let aim: Wave = [0.5, 0.5]
let me: Wave = [0.5, 0.5]
let decoys: Wave[] = []
let sound: ReturnType<typeof createRadioSound> | null = null

function stopSound() {
  sound?.stop()
  sound = null
}

function startSound() {
  stopSound()
  if (audio.allows('village') && Howler.ctx && Howler.masterGain)
    sound = createRadioSound(Howler.ctx, Howler.masterGain, audio.sfxVolume, setup.pitch)
}

function start() {
  const lines = props.mission === 'signal'
    ? [`${k}.message.signal`]
    : [1, 2, 3].map(n => `${k}.message.${props.mission}${n}`)
  message.value = t(lines[Math.floor(Math.random() * lines.length)])
  time = 0
  jam = 0
  nextJam = between(7, 11)
  done.value = 0
  left.value = setup.time
  aim = [0.5, 0.5]
  me = [0.5, 0.5]
  dial.value = aim
  base = place([aim])
  station = [...base]
  decoys = []
  for (let i = 0; i < setup.decoys; i++)
    decoys.push(place([base, aim, ...decoys]))
  phase.value = 'play'
  startSound()
}

/** La musique s'efface pendant l'écoute : la voix et le souffle guident le réglage. */
watch([phase, paused], ([now, hold]) => {
  const listening = now === 'play' && !hold
  audio.duckMusic(listening ? 0.2 : 1)
  if (!listening)
    stopSound()
  else if (!sound)
    startSound()
})

function finish(ok: boolean) {
  phase.value = ok ? 'won' : 'lost'
  stopSound()
  audio.playSynthSfx(ok ? 'vfLock' : 'vfLost')
  if (!ok)
    return
  const ratio = left.value / setup.time
  stars.value = ratio > 0.45
    ? 3
    : ratio > 0.2
      ? 2
      : 1
  if (props.mission === 'signal')
    store.signal = true
  else
    store.captureRadio(props.mission, stars.value)
}

/** Forme ronde (la tienne, la pub) ou en angles (eux, au pas). */
function draw(ctx: CanvasRenderingContext2D, width: number, height: number, [length, amp]: Wave, color: string, sharp: boolean, line: number, alpha = 1, noise = 0) {
  const cycles = 7 - length * 5
  const size = (0.08 + amp * 0.3) * height
  ctx.beginPath()
  for (let x = 0; x <= width; x += 3) {
    const angle = (x / width * cycles - time * 1.6) * Math.PI * 2
    const s = sharp
      ? Math.asin(Math.sin(angle)) * 2 / Math.PI
      : Math.sin(angle)
    const y = height * 0.55 - s * size + (noise
      ? (Math.random() - 0.5) * noise * height
      : 0)
    if (x)
      ctx.lineTo(x, y)
    else
      ctx.moveTo(x, y)
  }
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = line
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.globalAlpha = 1
}

function render(quality: number) {
  const el = canvas.value
  const ctx = el?.getContext('2d')
  if (!el || !ctx)
    return
  const ratio = Math.min(window.devicePixelRatio, 2)
  const width = el.clientWidth
  const height = el.clientHeight
  if (el.width !== Math.round(width * ratio) || el.height !== Math.round(height * ratio)) {
    el.width = Math.round(width * ratio)
    el.height = Math.round(height * ratio)
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = 'rgba(143,208,200,.14)'
  for (let x = 0; x < width; x += 32) ctx.fillRect(x, 0, 1, height)
  for (let y = height * 0.55 % 32; y < height; y += 32) ctx.fillRect(0, y, width, 1)
  for (const d of decoys) draw(ctx, width, height, d, '#f472d0', false, 3, 0.75)
  const seen = setup.faint
    ? clamp(0.5 + Math.sin(time * 1.3) * 0.9)
    : 1
  draw(ctx, width, height, station, '#ff9f43', true, 7, jam > 0
    ? 0.25
    : 0.15 + 0.7 * Math.max(seen, quality), jam > 0
    ? 0.25
    : 0)
  if (jam > 0) {
    draw(ctx, width, height, [
      Math.random(),
      between(0.3, 1),
    ], '#8fd0c8', false, 3, 0.4, 0.15)
  }
  draw(ctx, width, height, me, quality > 0.8
    ? '#4ade80'
    : '#fff', quality > 0.8, 3)
}

let slow = 0
function scramble(quality: number) {
  const from = Math.floor(done.value * message.value.length)
  const symbols = '#%&?*▒░'
  return [
    ...message.value.slice(from, from + 24),
  ]
    .map(ch => ch === ' '
      ? ' '
      : Math.random() < quality * 0.5
        ? ch
        : symbols[Math.floor(Math.random() * symbols.length)])
    .join('')
}

useRafFn(({ delta }) => {
  if (phase.value !== 'play' || paused.value)
    return
  const dt = Math.min(0.05, delta / 1000)
  time += dt
  const second = Math.ceil(left.value)
  left.value -= dt
  if (left.value > 0 && left.value < 10 && Math.ceil(left.value) < second)
    audio.playSynthSfx('vfTick')
  const drift = setup.drift / 130
  station = [
    clamp(base[0] + drift * Math.sin(time * 0.33) + drift * 0.3 * Math.sin(time * 0.9)),
    clamp(base[1] + drift * Math.sin(time * 0.41 + 2)),
  ]
  if (setup.jam) {
    jam -= dt
    nextJam -= dt
    if (nextJam <= 0) {
      jam = 3
      nextJam = between(10, 15)
    }
  }
  const ease = 1 - Math.exp(-dt * 18)
  me = [me[0] + (aim[0] - me[0]) * ease, me[1] + (aim[1] - me[1]) * ease]

  const off = gap(me, station)
  const quality = jam > 0
    ? 0
    : clamp(1 - Math.max(0, off - 0.045) / 0.17)
  const decoy = decoys.some(d => gap(me, d) < 0.08)
  if (quality > 0.5 && !decoy)
    done.value = Math.min(1, done.value + dt * quality / 13)

  const dl = station[0] - me[0]
  const dh = station[1] - me[1]
  const hint = Math.abs(dl) > Math.abs(dh)
    ? (dl > 0
        ? 'longer'
        : 'shorter')
    : (dh > 0
        ? 'higher'
        : 'lower')
  tone.value = decoy
    ? 'ad'
    : quality > 0.8
      ? 'good'
      : quality > 0.2
        ? 'near'
        : 'far'
  status.value = t(`${k}.status.${jam > 0
    ? 'jam'
    : decoy
      ? 'ad'
      : quality > 0.8
        ? 'locked'
        : hint}`)
  slow += dt
  if (slow > 0.09) {
    slow = 0
    tape.value = decoy
      ? t(`${k}.ad`)
      : scramble(quality)
  }
  sound?.update({ quality, off, jam: jam > 0, decoy })
  render(quality)
  if (done.value >= 1)
    finish(true)
  else if (left.value <= 0)
    finish(false)
})

const decoded = computed(() => message.value.slice(0, Math.floor(done.value * message.value.length)))

function tune(dl: number, dh: number) {
  aim = [
    clamp(aim[0] + dl),
    clamp(aim[1] + dh),
  ]
  dial.value = aim
}

/* Glisser n'importe où ; à la souris, pointeur caché et verrouillé tant qu'on clique. */
let grab: { x: number, y: number } | null = null

function move(dx: number, dy: number) {
  const el = canvas.value!
  tune(dx / Math.max(260, el.clientWidth * 0.8), -dy / Math.max(220, el.clientHeight * 0.9))
}

function release() {
  grab = null
  held.value = false
  if (document.pointerLockElement === canvas.value)
    document.exitPointerLock()
}

function down(e: PointerEvent) {
  const el = canvas.value!
  grab = { x: e.clientX, y: e.clientY }
  held.value = true
  el.setPointerCapture(e.pointerId)
  if (!sound)
    startSound()
  // Le navigateur peut refuser le verrouillage : le glissé marche quand même, curseur caché.
  if (e.pointerType === 'mouse')
    (el.requestPointerLock() as unknown as Promise<void> | undefined)?.catch(() => {})
}

function drag(e: PointerEvent) {
  if (!grab)
    return
  if (document.pointerLockElement === canvas.value)
    move(e.movementX, e.movementY)
  else
    move(e.clientX - grab.x, e.clientY - grab.y)
  grab = { x: e.clientX, y: e.clientY }
}

/* Les deux boutons du poste : on les tourne au doigt, à la souris ou au clavier. */
const KNOBS = ['length', 'height'] as const
type Knob = typeof KNOBS[number]
function turn(knob: Knob, by: number) {
  return knob === 'length'
    ? tune(by, 0)
    : tune(0, by)
}
let twist: { knob: Knob, x: number, y: number } | null = null
function knobDown(knob: Knob, e: PointerEvent) {
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  twist = { knob, x: e.clientX, y: e.clientY }
}
function knobMove(e: PointerEvent) {
  if (!twist)
    return
  turn(twist.knob, (e.clientX - twist.x - (e.clientY - twist.y)) / 220)
  twist = { knob: twist.knob, x: e.clientX, y: e.clientY }
}
function knobKey(knob: Knob, e: KeyboardEvent) {
  const by = {
    ArrowLeft: -0.02,
    ArrowDown: -0.02,
    ArrowRight: 0.02,
    ArrowUp: 0.02,
  }[e.key]
  if (!by)
    return
  e.preventDefault()
  e.stopPropagation()
  turn(knob, by)
}
function again() {
  audio.playSynthSfx('vfTap')
  start()
}

function wheel(e: WheelEvent) {
  const step = -Math.sign(e.deltaY) * 0.02
  if (e.shiftKey)
    tune(-step, 0)
  else
    tune(0, step)
}

useEventListener('keydown', (e: KeyboardEvent) => {
  const steps: Record<string, Wave> = {
    ArrowLeft: [-0.02, 0],
    ArrowRight: [0.02, 0],
    ArrowUp: [0, 0.02],
    ArrowDown: [0, -0.02],
  }
  const step = steps[e.key]
  if (step && !paused.value && phase.value === 'play') {
    e.preventDefault()
    tune(...step)
  }
})
useEventListener('blur', release)

onMounted(() => {
  start()
  audio.duckMusic(0.2)
})
onBeforeUnmount(() => {
  release()
  stopSound()
  audio.duckMusic(1)
})
</script>

<template>
  <div class="desk" :class="{ 'desk--room': mission !== 'signal' }">
    <VillageFBeach v-if="mission === 'signal'" />
    <div class="radio">
      <svg class="radio__antenna" viewBox="0 0 120 40" aria-hidden="true">
        <path d="M14 40L96 6" />
        <circle cx="98" cy="5" r="5" />
      </svg>
      <div class="radio__face">
        <div class="screen">
          <canvas
            ref="canvas"
            class="absolute inset-0 h-full w-full touch-none"
            :class="held ? 'cursor-none' : 'cursor-grab'"
            :aria-label="t(`${k}.canvas`)"
            @pointerdown="down"
            @pointermove="drag"
            @pointerup="release"
            @pointercancel="release"
            @wheel.prevent="wheel"
          />
          <b class="status" :class="`is-${tone}`" aria-live="polite">{{ status }}</b>
        </div>
        <p class="tape">
          <span><span>{{ decoded }}</span><span class="opacity-40">{{ tape }}</span></span>
        </p>
        <div class="speaker" aria-hidden="true">
          <i class="speaker__led" :class="`is-${tone}`" />
        </div>
        <div v-for="(knob, i) in KNOBS" :key="knob" class="knob" :class="`knob--${knob}`">
          <div
            role="slider"
            tabindex="0"
            class="knob__dial"
            :aria-label="t(`${k}.${knob}`)"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="Math.round(dial[i] * 100)"
            :style="{ transform: `rotate(${dial[i] * 270 - 135}deg)` }"
            :data-test="`vf-radio-${knob}`"
            @pointerdown="knobDown(knob, $event)"
            @pointermove="knobMove"
            @pointerup="twist = null"
            @pointercancel="twist = null"
            @keydown="knobKey(knob, $event)"
          />
          <span>{{ t(`${k}.${knob}`) }}</span>
        </div>
        <div class="gauges">
          <div class="gauge">
            <span>{{ t(`${k}.time`) }}</span><b>{{ t(`${k}.left`, { n: Math.max(0, Math.ceil(left)) }) }}</b>
            <div role="meter" :aria-label="t(`${k}.time`)" aria-valuemin="0" :aria-valuemax="setup.time" :aria-valuenow="Math.round(left)">
              <i :class="{ 'is-short': left < 10 }" :style="{ width: `${Math.max(0, left / setup.time) * 100}%` }" />
            </div>
          </div>
          <div class="gauge gauge--done">
            <span>{{ t(`${k}.decoded`) }}</span><b>{{ Math.round(done * 100) }} %</b>
            <div role="meter" :aria-label="t(`${k}.decoded`)" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(done * 100)">
              <i :style="{ width: `${done * 100}%` }" />
            </div>
          </div>
          <button v-tooltip="t(`${k}.restart`)" type="button" class="again" :aria-label="t(`${k}.restart`)" @click="again">
            <span class="i-carbon:restart" aria-hidden="true" />
          </button>
        </div>

        <div v-if="phase !== 'play'" class="result" role="status">
          <VillageFNotice
            :title="t(`${k}.${phase === 'won' && mission === 'signal' ? 'wonSignal' : phase}`)"
            :mark="phase === 'won' ? 'yes' : 'no'"
            :stars="phase === 'won' ? stars : undefined"
            :stars-label="t(`${k}.stars`, { n: stars })"
          >
            <template v-if="phase === 'won'">
              <p class="printed">
                {{ message }}
              </p>
              <b>{{ t(`${k}.unlocked.${mission}`) }}</b>
            </template>
            <span v-else>{{ t(`${k}.lostText`, { n: Math.round(done * 100) }) }}</span>
            <template #actions>
              <!-- Capté, on continue ; raté, on réessaie. -->
              <UiButton
                :variant="phase === 'won' ? 'plain' : 'outline'"
                native-type="button"
                :class="{ second: phase !== 'won' }"
                data-test="vf-radio-back"
                @click="emit('back')"
              >
                <span v-if="mission !== 'signal'" class="i-carbon:arrow-left" aria-hidden="true" />
                {{ mission !== 'signal' ? t('components.layout.VillageExit.label') : t(`${k}.${phase === 'won' ? 'map' : 'leave'}`) }}
              </UiButton>
              <UiButton
                :variant="phase === 'won' ? 'outline' : 'plain'"
                native-type="button"
                :class="{ second: phase === 'won' }"
                class="radio__again"
                @click="again"
              >
                {{ t(`${k}.restart`) }}
              </UiButton>
            </template>
          </VillageFNotice>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.desk {
  container-type: size;
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 0;
  overflow: hidden;
  border-radius: 0.75rem;
}
/* La cabane du village : des planches. */
.desk--room {
  background: repeating-linear-gradient(90deg, #d8bf92 0 4.5rem, #c3a676 4.5rem 4.625rem);
}
:global(html.dark .desk--room) {
  background: repeating-linear-gradient(90deg, #352a33 0 4.5rem, #251d26 4.5rem 4.625rem);
}
.radio {
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
  max-width: 58rem;
  max-height: 36rem;
  flex-direction: column;
  padding: 0.25rem;
}
.radio__antenna {
  display: none;
  flex: none;
  width: 7.5rem;
  height: 2.5rem;
  margin: 0 0 -2px 1.5rem;
  stroke: #15131c;
  stroke-width: 5;
  fill: #e11d48;
}
:global(html.dark .radio__antenna) {
  stroke: #8d86a8;
}
.radio__antenna circle {
  stroke-width: 2.5;
}
.radio__face {
  position: relative;
  display: grid;
  flex: 1;
  grid-template:
    'screen screen screen' minmax(0, 1fr)
    'tape tape tape' auto
    'length speaker height' auto
    'gauges gauges gauges' auto / auto minmax(0, 1fr) auto;
  gap: 0.375rem 0.75rem;
  min-height: 0;
  padding: 0.5rem;
  border: 3px solid #15131c;
  border-radius: 1.125rem;
  background: #b4532f;
  color: #fff6e0;
}
.screen {
  position: relative;
  grid-area: screen;
  min-height: 0;
  overflow: hidden;
  border: 3px solid #15131c;
  border-radius: 0.75rem;
  background: #021013;
}
.status {
  position: absolute;
  top: 0.375rem;
  left: 0.5rem;
  padding: 0.0625rem 0.5rem;
  border-radius: 0.375rem;
  background: rgb(2 16 19 / 0.85);
  pointer-events: none;
  color: #ff7a8c;
}
.status.is-near {
  color: #fbbf24;
}
.status.is-good {
  color: #4ade80;
}
.status.is-ad {
  color: #f472d0;
}
/* Le message s'imprime : les dernières lignes restent en vue, jamais coupées. */
.tape {
  display: flex;
  grid-area: tape;
  align-items: flex-end;
  height: 2.5rem;
  margin: 0;
  overflow: hidden;
  border: 0.25rem solid #f4efe2;
  border-width: 0.25rem 0.5rem;
  border-radius: 0.375rem;
  background: #f4efe2;
  color: #1b1b1b;
  font:
    700 0.75rem/1rem ui-monospace,
    monospace;
  overflow-wrap: anywhere;
}
.speaker {
  position: relative;
  grid-area: speaker;
  min-height: 2.75rem;
  border-radius: 0.625rem;
  background: radial-gradient(circle, #2a1610 0.14rem, transparent 0.16rem) 0 0 / 0.625rem 0.625rem #d9774a;
}
.speaker__led {
  position: absolute;
  top: 0.375rem;
  right: 0.375rem;
  width: 0.75rem;
  height: 0.75rem;
  border: 2px solid #15131c;
  border-radius: 50%;
  background: #7f1d1d;
}
.speaker__led.is-near {
  background: #fbbf24;
}
.speaker__led.is-good {
  background: #4ade80;
}
.speaker__led.is-ad {
  background: #f472d0;
}
.knob {
  display: flex;
  min-width: 3.75rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.125rem;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1;
}
.knob--length {
  grid-area: length;
}
.knob--height {
  grid-area: height;
}
.knob__dial {
  position: relative;
  width: 2.75rem;
  height: 2.75rem;
  border: 3px solid #15131c;
  border-radius: 50%;
  background: #f4efe2;
  cursor: grab;
  touch-action: none;
}
.knob__dial::after {
  content: '';
  position: absolute;
  top: 0.125rem;
  left: calc(50% - 0.1875rem);
  width: 0.375rem;
  height: 0.875rem;
  border-radius: 0.1875rem;
  background: #b4532f;
}
.knob__dial:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 2px;
}
.gauges {
  display: flex;
  grid-area: gauges;
  align-items: center;
  gap: 0.75rem;
}
.gauge {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 0.1875rem;
  font-size: 0.75rem;
  line-height: 1;
}
.gauge b {
  font-variant-numeric: tabular-nums;
}
.gauge div {
  grid-column: 1 / -1;
  height: 0.625rem;
  overflow: hidden;
  border-radius: 9999px;
  background: #5e2413;
}
.gauge i {
  display: block;
  height: 100%;
  background: #fbbf24;
}
.gauge i.is-short {
  background: #ff5a4d;
}
.gauge--done i {
  background: #4ade80;
}
.again {
  display: grid;
  flex: none;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border: 3px solid #15131c;
  border-radius: 0.625rem;
  background: #f4efe2;
  color: #1b1b1b;
  font-size: 1.125rem;
  cursor: pointer;
}
.result {
  container-type: size;
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: 0.9375rem;
  background: rgb(3 14 17 / 0.6);
}
/* Le message, sur la bande de papier du poste. */
.printed {
  margin: 0;
  color: #15131c;
  padding: 0.25rem 0.5rem;
  border: 2px dashed #b8ad93;
  background: #f4efe2;
  font:
    700 0.75rem/1.25 ui-monospace,
    monospace;
}
.result .second {
  border: 2px solid currentcolor;
  color: #15131c;
}
:global(html.dark .result .second) {
  color: #f4efe2;
}
@container (min-height: 27rem) {
  .radio__antenna {
    display: block;
  }
  .radio__face {
    gap: 0.625rem 0.75rem;
    padding: 0.75rem;
  }
  .tape {
    height: 4.5rem;
  }
  .speaker {
    min-height: 4.5rem;
  }
  .knob__dial {
    width: 3.75rem;
    height: 3.75rem;
  }
}
/* En largeur, le haut-parleur d'un côté et les boutons de l'autre. */
@container (min-width: 40rem) {
  .radio__face {
    grid-template:
      'speaker screen length' minmax(0, 1fr)
      'speaker screen height' minmax(0, 1fr)
      'speaker tape tape' auto
      'gauges gauges gauges' auto / 10rem minmax(0, 1fr) 6rem;
  }
  .speaker {
    background-size: 1rem 1rem;
  }
  .knob__dial {
    width: 4.5rem;
    height: 4.5rem;
  }
}
:global(html.dark .desk .tape),
:global(html.dark .desk .again),
:global(html.dark .desk .printed),
:global(html.dark .result .printed) {
  border-color: #4a465a;
  background: #262333;
  color: #f4efe2;
}
:global(html.dark .desk .knob__dial) {
  background: #b9b2a2;
}
</style>
