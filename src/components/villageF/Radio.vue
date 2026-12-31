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
  base = place([aim])
  station = [...base]
  decoys = []
  for (let i = 0; i < setup.decoys; i++)
    decoys.push(place([base, aim, ...decoys]))
  phase.value = 'play'
  startSound()
}

function finish(ok: boolean) {
  phase.value = ok ? 'won' : 'lost'
  stopSound()
  audio.playSynthSfx(ok ? 'capCatch' : 'capFail')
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
  if (phase.value !== 'play')
    return
  const dt = Math.min(0.05, delta / 1000)
  time += dt
  left.value -= dt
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
  if (step && phase.value === 'play') {
    e.preventDefault()
    tune(...step)
  }
})
useEventListener('blur', release)

onMounted(start)
onBeforeUnmount(() => {
  release()
  stopSound()
})
</script>

<template>
  <div class="relative h-full min-h-0 w-full flex flex-col gap-2 p-2">
    <div class="screen relative min-h-0 flex-1 overflow-hidden rounded-2xl">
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
      <span class="pad">{{ t(`${k}.pad`) }}</span>
    </div>
    <div class="h-2 flex-none overflow-hidden rounded-full bg-gray-500/30" role="meter" :aria-label="t(`${k}.time`)" :aria-valuenow="Math.round(left)">
      <div class="h-full bg-amber-400" :style="{ width: `${Math.max(0, left / setup.time) * 100}%` }" />
    </div>
    <p class="tape m-0 flex-none">
      <span>{{ decoded }}</span><span class="opacity-40">{{ tape }}</span>
    </p>
    <div class="h-2 flex-none overflow-hidden rounded-full bg-gray-500/30" role="meter" :aria-label="t(`${k}.decoded`)" :aria-valuenow="Math.round(done * 100)">
      <div class="h-full bg-emerald-400" :style="{ width: `${done * 100}%` }" />
    </div>
    <UiButton class="flex-none self-center" variant="ghost" tone="neutral" size="sm" @click="start">
      <div class="i-carbon:restart" aria-hidden="true" />
      <span>{{ t(`${k}.restart`) }}</span>
    </UiButton>

    <div v-if="phase !== 'play'" class="result" role="status">
      <b class="text-2xl">{{ t(`${k}.${phase === 'won' && mission === 'signal' ? 'wonSignal' : phase}`) }}</b>
      <template v-if="phase === 'won'">
        <span class="text-3xl text-amber-300" :aria-label="t(`${k}.stars`, { n: stars })">{{ '★'.repeat(stars) }}{{ '☆'.repeat(3 - stars) }}</span>
        <p class="m-0 max-w-sm">
          {{ message }}
        </p>
        <b class="text-emerald-300">{{ t(`${k}.unlocked.${mission}`) }}</b>
      </template>
      <p v-else class="m-0">
        {{ t(`${k}.lostText`, { n: Math.round(done * 100) }) }}
      </p>
      <div class="flex flex-wrap justify-center gap-2">
        <UiButton variant="tonal" tone="neutral" @click="start">
          {{ t(`${k}.restart`) }}
        </UiButton>
        <UiButton @click="emit('back')">
          {{ t(`${k}.${mission !== 'signal' ? 'back' : phase === 'won' ? 'map' : 'leave'}`) }}
        </UiButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.screen {
  background: #021013;
  border: 2px solid #1c6b6b;
  min-height: 9rem;
}
.status {
  position: absolute;
  left: 0.75rem;
  top: 0.5rem;
  pointer-events: none;
  color: #ff7a8c;
  text-shadow: 0 0 8px #000;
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
.pad {
  position: absolute;
  right: 0.75rem;
  bottom: 0.4rem;
  font-size: 0.75rem;
  color: #8fd0c8;
  pointer-events: none;
}
.tape {
  background: #f4efe2;
  color: #1b1b1b;
  border-radius: 0.75rem;
  padding: 0.5rem 0.75rem;
  height: 5rem;
  overflow: hidden;
  font:
    700 0.85rem/1.4 ui-monospace,
    monospace;
  overflow-wrap: anywhere;
}
.result {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  text-align: center;
  padding: 1rem;
  background: rgb(3 14 17 / 0.95);
  color: #fff;
  border-radius: 1rem;
}
</style>
