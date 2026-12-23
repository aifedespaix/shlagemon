<script setup lang="ts">
import type { UltraScore } from '~/utils/ultraSound'
import { expressJingle } from '~/utils/celebrationSound'
import { startUltraScore, ULTRA_TIMELINE } from '~/utils/ultraSound'

/**
 * Transformation ultra shiny au retour du labo (~10 s) : le Shlagémon revient
 * sous sa forme normale, des particules prismatiques se resserrent sur lui, son
 * image se dédouble en trichromie et tremble de plus en plus fort, tout se fige
 * (silence), puis flash, ondes de choc et forme ultra sous un halo arc-en-ciel.
 * Musique et bruitages : utils/ultraSound.ts. « Réduire les animations » :
 * carte statique sans flash ni particules.
 */
const store = useUltraSceneStore()
const audio = useAudioStore()
const reduced = useReducedMotion()
const { t } = useI18n()
const k = 'components.laboratory.UltraScene'

const dlg = ref<HTMLDialogElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const core = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const base = ref<HTMLElement | null>(null)
const ghostA = ref<HTMLElement | null>(null)
const ghostB = ref<HTMLElement | null>(null)
const ultra = ref<HTMLElement | null>(null)
const halo = ref<HTMLElement | null>(null)
const bg = ref<HTMLElement | null>(null)
const flashEl = ref<HTMLElement | null>(null)
const banner = ref<HTMLElement | null>(null)
const shadow = ref<HTMLElement | null>(null)
const rings = ref<HTMLElement[]>([])

const cur = computed(() => store.current)
const message = ref('')
const hint = ref('')
const done = ref(false)
const canSkip = ref(false)
const baseVisible = ref(false)
const ultraVisible = ref(false)

let token = 0
let skipped = false
let skipResolve: (() => void) | null = null
let score: UltraScore | null = null

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms)
    skipResolve = () => {
      clearTimeout(timer)
      resolve()
    }
  })
}

function check(id: number) {
  if (id !== token || skipped)
    throw new Error('skip')
}

function anim(el: Element | null, kf: Keyframe[], opts: KeyframeAnimationOptions) {
  return el?.animate(kf, { fill: 'forwards', easing: 'ease-in-out', ...opts }).finished ?? Promise.resolve()
}

/* ---------- Particules (canvas) ---------- */

interface Particle {
  kind: 'in' | 'out' | 'spark'
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  a: number
  r: number
  life: number
  max: number
  hue: number
  size: number
  swirl: number
}

const particles: Particle[] = []
let raf = 0
let last = 0
let cx = 0
let cy = 0
let w = 0
let h = 0
let dpr = 1
let spawnRate = 0 // particules entrantes par seconde
let sparkRate = 0
let spawnAcc = 0
let sparkAcc = 0
let hueBase = 0

function measure() {
  const c = canvas.value
  const st = stage.value
  const co = core.value
  if (!c || !st || !co)
    return
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  w = st.clientWidth
  h = st.clientHeight
  c.width = Math.round(w * dpr)
  c.height = Math.round(h * dpr)
  const sr = st.getBoundingClientRect()
  const cr = co.getBoundingClientRect()
  cx = cr.left - sr.left + cr.width / 2
  cy = cr.top - sr.top + cr.height / 2
}

function spawnIn() {
  const R = Math.max(w, h) * 0.55
  const a = Math.random() * Math.PI * 2
  particles.push({
    kind: 'in',
    x: 0,
    y: 0,
    px: cx,
    py: cy,
    vx: 0,
    vy: 0,
    a,
    r: R * (0.7 + Math.random() * 0.4),
    life: 0,
    max: 1.1 + Math.random() * 0.6,
    hue: (hueBase + Math.random() * 120) % 360,
    size: 2 + Math.random() * 2,
    swirl: 1.6 + Math.random(),
  })
}

function burst(n: number) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const v = 160 + Math.random() * 520
    particles.push({
      kind: 'out',
      x: cx,
      y: cy,
      px: cx,
      py: cy,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      a: 0,
      r: 0,
      life: 0,
      max: 0.9 + Math.random() * 0.9,
      hue: Math.random() * 360,
      size: 4 + Math.random() * 6,
      swirl: 0,
    })
  }
}

function spawnSpark() {
  particles.push({
    kind: 'spark',
    x: cx + (Math.random() - 0.5) * w * 0.8,
    y: cy - h * 0.35 + Math.random() * h * 0.5,
    px: 0,
    py: 0,
    vx: (Math.random() - 0.5) * 12,
    vy: 14 + Math.random() * 30,
    a: 0,
    r: 0,
    life: 0,
    max: 1.6 + Math.random() * 1.6,
    hue: Math.random() * 360,
    size: 3 + Math.random() * 5,
    swirl: Math.random() * 6,
  })
}

function frame(now: number) {
  const c = canvas.value
  const g = c?.getContext('2d')
  if (!c || !g) {
    raf = 0
    return
  }
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
  last = now
  hueBase = (hueBase + dt * 90) % 360
  spawnAcc += spawnRate * dt
  while (spawnAcc >= 1 && particles.length < 260) {
    spawnIn()
    spawnAcc -= 1
  }
  sparkAcc += sparkRate * dt
  while (sparkAcc >= 1 && particles.length < 260) {
    spawnSpark()
    sparkAcc -= 1
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, w, h)
  g.globalCompositeOperation = 'lighter'
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]!
    p.life += dt
    const u = p.life / p.max
    if (u >= 1) {
      particles.splice(i, 1)
      continue
    }
    if (p.kind === 'in') {
      const e = (1 - u) ** 2
      const ang = p.a + u * p.swirl
      p.x = cx + Math.cos(ang) * p.r * e
      p.y = cy + Math.sin(ang) * p.r * e
      g.strokeStyle = `hsla(${p.hue},95%,65%,${0.25 + 0.7 * u})`
      g.lineWidth = p.size
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(p.px, p.py)
      g.lineTo(p.x, p.y)
      g.stroke()
      p.px = p.x
      p.py = p.y
      continue
    }
    if (p.kind === 'out') {
      const f = 0.1 ** dt
      p.vx *= f
      p.vy *= f
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    else {
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    const tw = p.kind === 'spark'
      ? 0.5 + 0.5 * Math.sin(p.life * 6 + p.swirl)
      : 1
    const alpha = (p.kind === 'spark'
      ? Math.min(1, u * 6, (1 - u) * 2)
      : 1 - u) * tw
    const s = p.size * (p.kind === 'out'
      ? 1 - u * 0.6
      : 1)
    g.save()
    g.translate(p.x, p.y)
    g.rotate(Math.PI / 4)
    g.fillStyle = `hsla(${p.hue},95%,68%,${Math.max(0, alpha)})`
    g.fillRect(-s / 2, -s / 2, s, s)
    g.restore()
  }
  raf = requestAnimationFrame(frame)
}

function startLoop() {
  measure()
  particles.length = 0
  spawnRate = 0
  sparkRate = 0
  if (!raf) {
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
}

function stopLoop() {
  if (raf)
    cancelAnimationFrame(raf)
  raf = 0
  particles.length = 0
  canvas.value?.getContext('2d')?.clearRect(0, 0, canvas.value.width, canvas.value.height)
}

/* ---------- Séquence ---------- */

function flash(ms = 700) {
  void anim(flashEl.value, [
    { opacity: 0 },
    { opacity: 1, offset: 0.12 },
    { opacity: 0 },
  ], { duration: ms, easing: 'ease-out' })
}

function shockwaves() {
  rings.value.forEach((r, i) => {
    r.animate([
      { opacity: 0.95, transform: 'scale(0.4)' },
      { opacity: 0, transform: 'scale(3.6)' },
    ], {
      duration: 1400,
      delay: i * 160,
      easing: 'cubic-bezier(.1,.7,.2,1)',
      fill: 'both',
    })
  })
}

function showBanner() {
  void anim(banner.value, [
    { opacity: 0, transform: 'scale(1.6)', letterSpacing: '0.5em' },
    { opacity: 1, transform: 'scale(1)', letterSpacing: '0.12em' },
  ], { duration: 700, easing: 'cubic-bezier(.2,.9,.2,1)' })
}

function finalState(name: string) {
  stopLoop()
  baseVisible.value = false
  ultraVisible.value = true
  halo.value?.getAnimations().forEach(a => a.cancel())
  if (halo.value)
    halo.value.style.opacity = '0.9'
  if (banner.value) {
    banner.value.getAnimations().forEach(a => a.cancel())
    banner.value.style.opacity = '1'
  }
  rings.value.forEach(r => r.style.opacity = '0')
  message.value = t(`${k}.result`, { name })
  hint.value = t(`${k}.hint`)
  done.value = true
}

function resetVisuals() {
  [
    base.value,
    ghostA.value,
    ghostB.value,
    ultra.value,
    halo.value,
    bg.value,
    banner.value,
    shadow.value,
    stage.value,
    flashEl.value,
    ...rings.value,
  ].forEach((e) => {
    e?.getAnimations().forEach(a => a.cancel())
    if (e)
      e.style.cssText = ''
  })
}

async function play() {
  const item = cur.value
  if (!item)
    return
  const id = ++token
  skipped = false
  done.value = false
  canSkip.value = false
  baseVisible.value = false
  ultraVisible.value = false
  hint.value = ''
  score?.stop()
  score = null
  stopLoop()
  const name = t(item.base.name)
  audio.pauseMusic()
  await nextTick()
  if (!dlg.value?.open && typeof dlg.value?.showModal === 'function')
    dlg.value.showModal()
  resetVisuals()
  if (reduced.value) {
    ultraVisible.value = true
    if (halo.value)
      halo.value.style.opacity = '0.8'
    if (banner.value)
      banner.value.style.opacity = '1'
    message.value = t(`${k}.result`, { name })
    hint.value = t(`${k}.reduced`)
    done.value = true
    expressJingle('shiny')
    return
  }
  const T = ULTRA_TIMELINE
  const ms = (s: number) => s * 1000
  message.value = t(`${k}.back`)
  baseVisible.value = true
  await nextTick()
  startLoop()
  score = startUltraScore()
  setTimeout(() => {
    if (id === token)
      canSkip.value = true
  }, 2000)
  try {
    // 0 → build : atterrissage du Shlagémon dans un cône de lumière.
    void anim(bg.value, [
      { opacity: 0 },
      { opacity: 1 },
    ], { duration: 1400 })
    void anim(shadow.value, [
      { opacity: 0, transform: 'scaleX(.4)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 900, delay: 300 })
    void anim(base.value, [
      { transform: 'translateY(-60px) scale(.85)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ], { duration: 1000, easing: 'cubic-bezier(.2,.9,.3,1)' })
    await wait(ms(T.build))
    check(id)

    // build → gather : le mal prend. Particules, trichromie, tremblement croissants.
    message.value = t(`${k}.radiation`)
    void anim(halo.value, [
      { opacity: 0, transform: 'scale(.5) rotate(0deg)' },
      { opacity: 0.55, transform: 'scale(1) rotate(540deg)' },
    ], {
      duration: ms(T.gather - T.build),
      easing: 'ease-in',
    })
    const buildMs = ms(T.gather - T.build)
    const ramp = (el: HTMLElement | null, kf: Keyframe[]) => anim(el, kf, { duration: buildMs, easing: 'ease-in' })
    void ramp(ghostA.value, [
      { opacity: 0, transform: 'translateX(0)' },
      { opacity: 0.8, transform: 'translateX(-14px)' },
    ])
    void ramp(ghostB.value, [
      { opacity: 0, transform: 'translateX(0)' },
      { opacity: 0.8, transform: 'translateX(14px)' },
    ])
    // Tremblement : pulsations de plus en plus rapides.
    const shake = base.value?.animate([
      { translate: '0 0' },
      { translate: '3px -2px' },
      { translate: '-3px 2px' },
      { translate: '0 0' },
    ], { duration: 260, iterations: Infinity })
    const steps = 12
    for (let i = 0; i < steps; i++) {
      const u = i / (steps - 1)
      spawnRate = 6 + 120 * u ** 1.4
      if (shake)
        shake.playbackRate = 1 + u * 5
      if (i === 5)
        message.value = t(`${k}.mutation`)
      await wait(buildMs / steps)
      check(id)
    }
    shake?.cancel()

    // gather : tout se fige, le sprite blanchit, le son se coupe.
    spawnRate = 0
    void anim(base.value, [
      { filter: 'brightness(1)' },
      { filter: 'brightness(0) invert(1)' },
    ], { duration: 350 })
    void anim(ghostA.value, [
      { opacity: 0.8 },
      { opacity: 0 },
    ], { duration: 200 })
    void anim(ghostB.value, [
      { opacity: 0.8 },
      { opacity: 0 },
    ], { duration: 200 })
    await wait(ms(T.reveal - T.gather))
    check(id)

    // reveal : flash, ondes de choc, forme ultra.
    baseVisible.value = false
    ultraVisible.value = true
    flash()
    shockwaves()
    burst(110)
    sparkRate = 14
    void anim(ultra.value, [
      { transform: 'scale(.6)', filter: 'brightness(6)' },
      { transform: 'scale(1.14)', filter: 'brightness(1.4)', offset: 0.35 },
      { transform: 'scale(1)', filter: 'brightness(1)' },
    ], { duration: 1100, easing: 'cubic-bezier(.2,.9,.2,1)' })
    void anim(halo.value, [
      { opacity: 1, transform: 'scale(1.5)' },
      { opacity: 0.85, transform: 'scale(1.1)' },
    ], { duration: 900, easing: 'ease-out' })
    stage.value?.animate([
      { translate: '0 0' },
      { translate: '-7px 5px' },
      { translate: '6px -5px' },
      { translate: '-3px 2px' },
      { translate: '0 0' },
    ], { duration: 420 })
    message.value = t(`${k}.result`, { name })
    hint.value = t(`${k}.hint`)
    await wait(500)
    check(id)
    showBanner()
    await wait(1300)
    done.value = true
  }
  catch {
    if (id === token)
      finalState(name)
  }
}

function skip() {
  skipped = true
  score?.stop()
  skipResolve?.()
}

function end() {
  token++
  score?.stop()
  score = null
  stopLoop()
  dlg.value?.close()
  store.next()
  if (!store.current)
    audio.resumeMusic()
}

function onKey() {
  if (done.value)
    end()
  else if (canSkip.value)
    skip()
}

watch(cur, (v) => {
  if (v)
    void play()
}, { immediate: true, flush: 'post' })

onBeforeUnmount(() => {
  score?.stop()
  stopLoop()
})
</script>

<template>
  <dialog
    v-if="cur"
    :key="cur.id"
    ref="dlg"
    class="ultra-scene"
    data-test="ultra-scene"
    @cancel.prevent="onKey"
  >
    <div ref="stage" class="ultra-scene__stage">
      <div ref="bg" class="ultra-scene__bg" />
      <div ref="banner" class="ultra-scene__banner" aria-hidden="true">
        {{ t(`${k}.banner`) }}
      </div>
      <div class="ultra-scene__arena">
        <div ref="core" class="ultra-scene__core">
          <div ref="halo" class="ultra-scene__halo" />
          <div v-for="i in 3" :key="i" :ref="(el) => { if (el) rings[i - 1] = el as HTMLElement }" class="ultra-scene__ring" />
          <div ref="shadow" class="ultra-scene__shadow" />
          <template v-if="baseVisible">
            <div ref="ghostA" class="ultra-scene__layer ultra-scene__ghost ultra-scene__ghost--a">
              <ShlagemonImage :id="cur.base.id" :shiny="cur.shiny" />
            </div>
            <div ref="ghostB" class="ultra-scene__layer ultra-scene__ghost ultra-scene__ghost--b">
              <ShlagemonImage :id="cur.base.id" :shiny="cur.shiny" />
            </div>
            <div ref="base" class="ultra-scene__layer">
              <ShlagemonImage :id="cur.base.id" :shiny="cur.shiny" />
            </div>
          </template>
          <!-- Masqué par une classe et pas par v-show : resetVisuals() vide les styles en ligne. -->
          <div ref="ultra" class="ultra-scene__layer" :class="{ 'ultra-scene__layer--hidden': !ultraVisible }">
            <ShlagemonImage :id="cur.base.id" :ultra="true" />
          </div>
        </div>
      </div>
      <canvas ref="canvas" class="ultra-scene__canvas" />
      <div ref="flashEl" class="ultra-scene__flash" />
      <div class="ultra-scene__text">
        <p class="text-lg font-bold">
          {{ message }}
        </p>
        <p class="text-xs opacity-70">
          {{ hint }}
        </p>
        <div class="mt-3 min-h-11 flex justify-center gap-2">
          <UiButton v-if="done" type="primary" data-test="ultra-continue" @click="end">
            {{ t(`${k}.continue`) }}
          </UiButton>
          <UiButton v-else-if="canSkip" type="default" @click="skip">
            {{ t(`${k}.skip`) }}
          </UiButton>
        </div>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.ultra-scene {
  position: fixed;
  inset: 0;
  width: 100%;
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: #0b0f1a;
  color: #fff;
}
.ultra-scene::backdrop {
  background: #0b0f1a;
}
.ultra-scene__stage {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.ultra-scene__bg {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 40%, #3a2a7a99, transparent 55%), linear-gradient(#0b0f1a, #121a2e);
}
.ultra-scene__arena {
  position: absolute;
  inset: 0 0 150px 0;
  display: grid;
  place-items: center;
}
.ultra-scene__core {
  position: relative;
  width: min(62vw, 38dvh, 320px);
  aspect-ratio: 1;
}
.ultra-scene__layer {
  position: absolute;
  inset: 0;
  z-index: 2;
}
.ultra-scene__layer--hidden {
  visibility: hidden;
}
.ultra-scene__ghost {
  opacity: 0;
  mix-blend-mode: screen;
  z-index: 1;
}
.ultra-scene__ghost--a {
  filter: hue-rotate(-70deg) saturate(2);
}
.ultra-scene__ghost--b {
  filter: hue-rotate(110deg) saturate(2);
}
.ultra-scene__halo {
  position: absolute;
  inset: -45%;
  border-radius: 50%;
  background: conic-gradient(from 0deg, #ff4d6d, #f5b301, #34d399, #38bdf8, #a78bfa, #ff4d6d);
  -webkit-mask: radial-gradient(circle, transparent 30%, #000 31%, transparent 68%);
  mask: radial-gradient(circle, transparent 30%, #000 31%, transparent 68%);
  opacity: 0;
  z-index: 0;
}
.ultra-scene__ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 4px solid #fff;
  box-shadow:
    0 0 0 3px #38bdf8,
    0 0 0 6px #a78bfa;
  opacity: 0;
  z-index: 3;
}
.ultra-scene__shadow {
  position: absolute;
  left: 15%;
  right: 15%;
  bottom: -4%;
  height: 8%;
  border-radius: 50%;
  background: #0007;
  opacity: 0;
  z-index: 0;
}
.ultra-scene__canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 4;
}
.ultra-scene__flash {
  position: absolute;
  inset: 0;
  z-index: 9;
  background: #fff;
  opacity: 0;
  pointer-events: none;
}
.ultra-scene__banner {
  position: absolute;
  left: 0;
  right: 0;
  top: max(6%, env(safe-area-inset-top));
  text-align: center;
  font-size: clamp(30px, 9vw, 64px);
  font-weight: 900;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  white-space: nowrap;
  opacity: 0;
  z-index: 6;
  background: linear-gradient(90deg, #ff4d6d, #f5b301, #34d399, #38bdf8, #a78bfa, #ff4d6d);
  background-size: 200% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: ultra-banner-slide 3s linear infinite;
}
@keyframes ultra-banner-slide {
  to {
    background-position: 200% 0;
  }
}
.ultra-scene__text {
  position: absolute;
  left: 0;
  right: 0;
  bottom: max(24px, env(safe-area-inset-bottom));
  padding: 0 16px;
  text-align: center;
  z-index: 7;
}
@media (prefers-reduced-motion: reduce) {
  .ultra-scene__banner {
    animation: none;
  }
}
</style>
