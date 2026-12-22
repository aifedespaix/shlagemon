<script setup lang="ts">
import type { ScoreSection } from '~/utils/anomalyScore'
import { allShlagemons } from '~/data/shlagemons'

/**
 * Cinématique d'annonce de l'anomalie (le Fâchisme), jouée une seule fois quand
 * le Shlagédex est complet : neuf temps (collection complète, silence,
 * révélation, propagation sur la carte, tempête sur Shlag Messenger, un
 * Shlagémon qui change, naissance de la Résistance, titre, mot de Merdant).
 *
 * Elle ne se passe pas : ni toucher, ni clavier, ni bouton « Passer ». Seul le
 * bouton final, qui n'apparaît qu'à la dernière scène, la referme. Elle n'est
 * validée qu'à la fin, donc un rechargement la rejoue depuis le début.
 * La musique épique est synthétisée (utils/anomalyScore.ts).
 *
 * Avec `replay` (revue depuis l'aide de l'anomalie), elle se ferme à tout moment
 * (croix ou Échap) et ne change rien à la partie.
 */
const props = defineProps<{ replay?: boolean }>()
const emit = defineEmits<{ (e: 'done', id: string): void }>()

const { t } = useI18n()
const anomaly = useAnomalyStore()
const reduced = useReducedMotion()
const sfx = useAnomalySfx()
const score = useAnomalyScore()

const STEP_MS = [
  7000,
  7500,
  9500,
  8000,
  9500,
  9500,
  10500,
  11000,
  0,
] as const
const LAST = STEP_MS.length - 1

const step = ref(0)
const total = allShlagemons.length
const counter = ref(total - 1)
const typed = ref('')
const typedSecond = ref('')
const tint = ref(0)
const glitch = ref(false)
const shaking = ref(false)
const infected = ref<number[]>([])
const level = ref(3)
const rarity = ref(12)
const titleChars = ref('')
const rulesShown = ref(0)
const badge = ref(false)
const postsShown = ref(0)
const angry = ref(0)
const fists = ref(0)
const ring = ref(0)
const subtitle = ref(false)
/** Le bouton final n'apparaît qu'au dernier temps, une fois le texte lu. */
const canFinish = ref(false)
const confetti = ref<Array<{ id: number, x: number, d: number, c: number }>>([])
const sprite = allShlagemons[0]

/** Messages de Shlag Messenger qui s'emballent pendant la tempête. */
const POSTS = [
  'marine',
  'eric',
  'jordan',
  'donald',
  'vladimir',
  'pascal',
] as const
const stars = Array.from({ length: 36 }, (_, k) => ({
  id: k,
  x: (k * 37) % 100,
  y: (k * 53) % 100,
  s: 1 + (k % 3),
  d: (k % 9) * 0.7,
}))

const NODES = [
  [40, 110],
  [90, 70],
  [140, 120],
  [190, 60],
  [240, 105],
  [285, 50],
  [110, 25],
  [225, 20],
  [60, 40],
  [170, 100],
] as const
const LAB = [160, 80] as const
const order = NODES
  .map((n, i) => ({
    i,
    d: Math.hypot(n[0] - LAB[0], n[1] - LAB[1]),
  }))
  .sort((a, b) => a.d - b.d)
  .map(o => o.i)

let timers: ReturnType<typeof setTimeout>[] = []
let intervals: ReturnType<typeof setInterval>[] = []
let advanceTimer: ReturnType<typeof setTimeout> | undefined

function later(fn: () => void, ms: number) {
  timers.push(setTimeout(fn, ms))
}
function clearAll() {
  timers.forEach(clearTimeout)
  intervals.forEach(clearInterval)
  timers = []
  intervals = []
  if (advanceTimer)
    clearTimeout(advanceTimer)
}
function typeInto(target: Ref<string>, text: string, speed = 30) {
  target.value = ''
  if (reduced.value) {
    target.value = text
    return
  }
  let i = 0
  const iv = setInterval(() => {
    target.value = text.slice(0, ++i)
    if (i >= text.length)
      clearInterval(iv)
  }, speed)
  intervals.push(iv)
}
function shake() {
  if (reduced.value)
    return
  shaking.value = false
  void nextTick(() => {
    shaking.value = true
    later(() => (shaking.value = false), 500)
  })
}

const SECTIONS: ScoreSection[] = [
  {
    pad: 0.5,
    bass: 0,
    arp: 1,
    drums: 0,
    lead: false,
    choir: false,
    prog: 'epic',
  },
  {
    pad: 0,
    bass: 0,
    arp: 0,
    drums: 1,
    lead: false,
    choir: false,
    prog: 'dark',
  },
  {
    pad: 0.6,
    bass: 1,
    arp: 0,
    drums: 1,
    lead: false,
    choir: false,
    prog: 'dark',
  },
  {
    pad: 0.6,
    bass: 1,
    arp: 2,
    drums: 2,
    lead: false,
    choir: false,
    prog: 'dark',
  },
  {
    pad: 0.5,
    bass: 2,
    arp: 2,
    drums: 2,
    lead: false,
    choir: false,
    prog: 'dark',
  },
  {
    pad: 0.8,
    bass: 2,
    arp: 2,
    drums: 3,
    lead: false,
    choir: false,
    prog: 'dark',
  },
  {
    pad: 0.9,
    bass: 1,
    arp: 1,
    drums: 2,
    lead: true,
    choir: true,
    prog: 'epic',
  },
  {
    pad: 1,
    bass: 2,
    arp: 2,
    drums: 3,
    lead: true,
    choir: true,
    prog: 'epic',
  },
  {
    pad: 0.7,
    bass: 1,
    arp: 1,
    drums: 1,
    lead: true,
    choir: false,
    prog: 'epic',
  },
]

/** Impact : onde de choc, secousse et coup de timbale. */
function boom(power = 1) {
  score.hit(power)
  if (reduced.value)
    return
  ring.value++
  shake()
}

function enter(i: number) {
  clearAll()
  sfx.stopDrone()
  glitch.value = false
  typed.value = ''
  typedSecond.value = ''
  step.value = i
  score.section(SECTIONS[i])
  if (i === 0) {
    tint.value = 0
    counter.value = total - 1
    later(() => {
      counter.value = total
      sfx.tone(523, 0.5, 'triangle', 0.18)
      sfx.tone(659, 0.5, 'triangle', 0.18, 0.12)
      sfx.tone(784, 0.5, 'triangle', 0.18, 0.24)
      sfx.tone(1047, 0.7, 'triangle', 0.18, 0.36)
      if (!reduced.value) {
        confetti.value = Array.from({ length: 70 }, (_, k) => ({
          id: k,
          x: Math.random() * 100,
          d: Math.random() * 0.8,
          c: k % 4,
        }))
        shake()
      }
    }, 1800)
    later(() => score.riser(3.2), 3400)
  }
  else if (i === 1) {
    glitch.value = !reduced.value
    sfx.startDrone(55)
    confetti.value = []
    typeInto(typed, t('components.anomaly.Reveal.radio'), 32)
  }
  else if (i === 2) {
    glitch.value = false
    typeInto(typed, t('components.anomaly.Reveal.lock'), 28)
    later(() => typeInto(typedSecond, t('components.anomaly.Reveal.disease'), 28), 4800)
    later(() => {
      sfx.noise(0.5, 0.25, 3000)
      sfx.tone(70, 0.9, 'sine', 0.4, 0.15, 35)
      tint.value = 0.8
      boom(1.1)
    }, 6200)
    later(() => (tint.value = 0.3), 7400)
  }
  else if (i === 3) {
    infected.value = []
    tint.value = 0.55
    sfx.startDrone(55)
    sfx.riseDrone(110, 6)
    typeInto(typed, t('components.anomaly.Reveal.spread'), 30)
    order.forEach((n, k) => later(() => {
      infected.value = [...infected.value, n]
      sfx.tone(520 + k * 60, 0.12, 'square', 0.07)
    }, 500 + k * 380))
    later(() => score.riser(3.5), 4200)
  }
  else if (i === 4) {
    glitch.value = !reduced.value
    postsShown.value = 0
    angry.value = 0
    sfx.startDrone(55)
    typeInto(typed, t('components.anomaly.Reveal.feedSay'), 30)
    POSTS.forEach((_, k) => later(() => {
      postsShown.value = k + 1
      sfx.tone(380 + k * 70, 0.08, 'square', 0.06)
    }, 1200 + k * 1100))
    const t0 = performance.now()
    const iv = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / 8000)
      angry.value = Math.round(4_812_906 * p * p)
      if (p >= 1)
        clearInterval(iv)
    }, 80)
    intervals.push(iv)
    later(() => score.riser(2.5), 6800)
  }
  else if (i === 5) {
    glitch.value = !reduced.value
    level.value = 3
    rarity.value = 12
    typeInto(typed, t('components.anomaly.Reveal.change'), 30)
    later(() => {
      const t0 = performance.now()
      const iv = setInterval(() => {
        const p = Math.min(1, (performance.now() - t0) / 3800)
        const e = p * p * (3 - 2 * p)
        level.value = Math.round(3 + 197 * e)
        rarity.value = Math.round(12 + 188 * e)
        if (p < 1 && Math.random() < 0.5)
          sfx.tone(300 + 700 * e + Math.random() * 80, 0.05, 'square', 0.05)
        if (p >= 1) {
          clearInterval(iv)
          sfx.tone(880, 0.8, 'sawtooth', 0.2, 0, 1760)
          boom(1.2)
        }
      }, 60)
      intervals.push(iv)
    }, 1200)
  }
  else if (i === 6) {
    glitch.value = false
    tint.value = 0.2
    fists.value = 0
    typeInto(typed, t('components.anomaly.Reveal.resistance'), 30)
    const t0 = performance.now()
    const iv = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / 9000)
      fists.value = Math.round(2_400_000 * p ** 1.6)
      if (p >= 1)
        clearInterval(iv)
    }, 80)
    intervals.push(iv)
  }
  else if (i === 7) {
    glitch.value = false
    tint.value = 0.4
    titleChars.value = ''
    rulesShown.value = 0
    const word = t('components.anomaly.Reveal.title')
    ;[...word].forEach((ch, k) => later(() => {
      titleChars.value += ch
      sfx.tone(90, 0.25, 'sine', 0.35, 0, 45)
      if (k === 0 || k === word.length - 1) {
        boom(k === 0
          ? 0.8
          : 1.4)
      }
    }, 600 + k * 240))
    later(() => (subtitle.value = true), 600 + word.length * 240 + 300)
    for (let k = 1; k <= 3; k++) {
      later(() => {
        rulesShown.value = k
        sfx.tone(660 + k * 110, 0.2, 'triangle', 0.12)
      }, 4800 + (k - 1) * 1000)
    }
  }
  else if (i === LAST) {
    tint.value = 0.18
    typeInto(typed, t('components.anomaly.Reveal.merdant'), 30)
    later(() => {
      badge.value = true
      sfx.tone(440, 0.6, 'triangle', 0.12)
    }, 3500)
    later(() => (canFinish.value = true), 6500)
  }
  if (STEP_MS[i] > 0)
    advanceTimer = setTimeout(enter, STEP_MS[i], i + 1)
}

function close() {
  clearAll()
  sfx.stopDrone()
  score.stop(2.5)
  emit('done', 'anomalyReveal')
}

function finish() {
  if (!canFinish.value)
    return
  if (!props.replay)
    anomaly.activate()
  close()
}

// Geste / bouton « retour » : ne ferme que la revue.
useBackLayer(close, () => !!props.replay)

/** La cinématique ne se passe pas : on avale les touches, sauf le bouton final. */
function onKey(e: KeyboardEvent) {
  if (props.replay && e.key === 'Escape') {
    e.preventDefault()
    e.stopImmediatePropagation()
    close()
    return
  }
  if (e.target instanceof HTMLButtonElement)
    return
  if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')
    e.preventDefault()
}

onMounted(() => {
  window.addEventListener('keydown', onKey, true)
  score.start()
  enter(0)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true)
  clearAll()
  sfx.stopDrone()
  score.stop(0.5)
})
</script>

<template>
  <Teleport to="body">
    <div
      class="reveal"
      :class="{ shaking }"
      role="dialog"
      aria-modal="true"
      :aria-label="t('components.anomaly.Reveal.aria')"
    >
      <div class="stars" aria-hidden="true">
        <i v-for="st in stars" :key="st.id" :style="{ left: `${st.x}%`, top: `${st.y}%`, width: `${st.s}px`, height: `${st.s}px`, animationDelay: `${st.d}s` }" />
      </div>
      <div class="tint" :style="{ opacity: tint }" />
      <div class="scan" :class="{ on: glitch }" />
      <div class="vignette" />
      <i v-if="ring" :key="ring" class="ring" />

      <div v-for="c in confetti" :key="c.id" class="confetti" :class="`c${c.c}`" :style="{ left: `${c.x}%`, animationDelay: `${c.d}s` }" />

      <section :key="step" class="scene" :class="{ glitch }" aria-live="polite">
        <template v-if="step === 0">
          <p class="who">
            {{ t('components.anomaly.Reveal.captureLabel') }}
          </p>
          <p class="big">
            {{ counter }} / {{ total }}
          </p>
          <p class="say">
            {{ counter === total ? t('components.anomaly.Reveal.complete') : t('components.anomaly.Reveal.last') }}
          </p>
        </template>

        <template v-else-if="step === 1">
          <p class="who">
            {{ t('components.anomaly.Reveal.whoRadio') }}
          </p>
          <p class="say">
            {{ typed }}
          </p>
        </template>

        <template v-else-if="step === 2">
          <p class="who">
            {{ t('components.anomaly.Reveal.whoMerdant') }}
          </p>
          <p class="say">
            {{ typed }}
          </p>
          <p class="say accent">
            {{ typedSecond }}
          </p>
        </template>

        <template v-else-if="step === 3">
          <p class="who">
            {{ t('components.anomaly.Reveal.whoSpread') }}
          </p>
          <svg viewBox="0 0 320 140" class="map" aria-hidden="true">
            <line v-for="(n, i) in NODES" :key="`l${i}`" :x1="LAB[0]" :y1="LAB[1]" :x2="n[0]" :y2="n[1]" stroke="#2a2f3d" />
            <circle
              v-for="(n, i) in NODES"
              :key="`n${i}`"
              :cx="n[0]"
              :cy="n[1]"
              :r="infected.includes(i) ? 8 : 6"
              :fill="infected.includes(i) ? '#c04dff' : '#4cd6a0'"
              class="node"
            />
            <circle :cx="LAB[0]" :cy="LAB[1]" r="9" fill="#ff4d8d" />
          </svg>
          <p class="say">
            {{ typed }}
          </p>
        </template>

        <template v-else-if="step === 4">
          <p class="who">
            {{ t('components.anomaly.Reveal.whoFeed') }}
          </p>
          <ul class="feed">
            <li v-for="(k, i) in POSTS" :key="k" :class="{ in: postsShown > i }">
              <b>{{ t(`components.anomaly.Reveal.post.${k}.name`) }}</b>
              <span>{{ t(`components.anomaly.Reveal.post.${k}.text`) }}</span>
            </li>
          </ul>
          <p class="big angry">
            <UiNum :value="angry" />
          </p>
          <p class="who">
            {{ t('components.anomaly.Reveal.angry') }}
          </p>
          <p class="say">
            {{ typed }}
          </p>
        </template>

        <template v-else-if="step === 5">
          <p class="who">
            {{ t('components.anomaly.Reveal.whoSprite') }}
          </p>
          <div class="sprite" :class="{ sick: rarity > 100 }">
            <ShlagemonImage :id="sprite.id" :alt="t(sprite.name)" :shiny="rarity > 100" />
          </div>
          <p class="big">
            {{ t('components.anomaly.Reveal.level', { n: level }) }}
          </p>
          <div class="rbar" aria-hidden="true">
            <i :style="{ width: `${rarity / 2}%`, background: rarity > 100 ? '#c04dff' : '#ffd34d' }" />
          </div>
          <p class="who">
            {{ t('components.anomaly.Reveal.rarity', { n: rarity }) }}
          </p>
          <p class="say">
            {{ typed }}
          </p>
        </template>

        <template v-else-if="step === 6">
          <p class="who hope">
            {{ t('components.anomaly.Reveal.whoResistance') }}
          </p>
          <p class="big hope">
            <UiNum :value="fists" />
          </p>
          <p class="who hope">
            {{ t('components.anomaly.Reveal.fists') }}
          </p>
          <p class="say">
            {{ typed }}
          </p>
        </template>

        <template v-else-if="step === 7">
          <p class="who">
            {{ t('components.anomaly.Reveal.kicker') }}
          </p>
          <p class="big title" :data-text="titleChars">
            {{ titleChars }}
          </p>
          <p class="who sub" :class="{ in: subtitle }">
            {{ t('components.anomaly.Reveal.subtitle') }}
          </p>
          <ul class="rules">
            <li v-for="k in 3" :key="k" :class="{ in: rulesShown >= k }">
              {{ t(`components.anomaly.Reveal.rule${k}`) }}
            </li>
          </ul>
        </template>

        <template v-else>
          <p class="who">
            {{ t('components.anomaly.Reveal.whoMerdant') }}
          </p>
          <p class="say">
            {{ typed }}
          </p>
          <UiButton v-if="canFinish" type="valid" class="go" @click="finish">
            {{ t('components.anomaly.Reveal.go') }}
          </UiButton>
        </template>
      </section>

      <div v-if="badge" class="badge">
        {{ t('components.anomaly.Reveal.badge') }}
      </div>

      <div class="bar top" />
      <div class="bar bottom" />
      <button v-if="replay" type="button" class="quit" @click="close">
        <span class="i-carbon-close" aria-hidden="true" />
        {{ t('components.anomaly.Reveal.quit') }}
      </button>

      <div class="controls">
        <span class="dots" aria-hidden="true">
          <i v-for="k in STEP_MS.length" :key="k" :class="{ on: k - 1 <= step }" />
        </span>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.reveal {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #07080c;
  color: #e7e9ee;
  font-family: ui-monospace, Menlo, monospace;
  overflow: hidden;
}
.reveal.shaking {
  animation: shake 0.5s;
}
.tint {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 40%, transparent 20%, #c04dff 140%);
  mix-blend-mode: screen;
  pointer-events: none;
  transition: opacity 3s;
}
.scan {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.04) 0 1px, transparent 1px 3px);
  opacity: 0;
  pointer-events: none;
}
.scan.on {
  opacity: 1;
}
.scene {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 24px;
  max-width: 640px;
  text-align: center;
}
.scene.glitch {
  animation: glitch 0.18s steps(2) infinite;
}
.who {
  font-size: 12px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #c04dff;
}
.big {
  font-size: clamp(30px, 8vw, 64px);
  font-weight: 700;
  letter-spacing: 0.04em;
}
.title {
  letter-spacing: 0.3em;
  min-height: 1.2em;
}
.say {
  font-family: system-ui, sans-serif;
  font-size: clamp(15px, 2.6vw, 21px);
  line-height: 1.4;
  max-width: 34ch;
  min-height: 1.4em;
}
.accent {
  color: #ff4d8d;
}
.map {
  width: min(420px, 80vw);
}
.node {
  transition:
    fill 0.4s,
    r 0.4s;
}
.sprite {
  width: min(180px, 40vw);
  height: min(180px, 40vw);
}
.sprite.sick {
  filter: drop-shadow(0 0 18px #c04dff);
}
.rbar {
  width: 190px;
  height: 10px;
  background: #2a2f3d;
}
.rbar i {
  display: block;
  height: 100%;
}
.rules {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
}
.rules li {
  border: 1px solid #c04dff;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: clamp(12px, 2vw, 15px);
  opacity: 0;
  transform: translateY(10px);
  transition: 0.5s;
}
.rules li.in {
  opacity: 1;
  transform: none;
}
.go {
  margin-top: 12px;
}
.badge {
  position: absolute;
  top: 14px;
  right: 14px;
  font-size: 12px;
  border: 1px solid #c04dff;
  color: #c04dff;
  padding: 3px 8px;
  border-radius: 99px;
  background: #07080c;
}
.quit {
  position: absolute;
  top: calc(12px + env(safe-area-inset-top));
  left: 12px;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 14px;
  font-size: 13px;
  border: 1px solid #c04dff;
  border-radius: 99px;
  background: #07080c;
  color: #e7e9ee;
  cursor: pointer;
}
.controls {
  position: absolute;
  bottom: 14px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 18px;
  cursor: default;
}
.dots {
  display: flex;
  gap: 6px;
}
.dots i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #2a2f3d;
}
.dots i.on {
  background: #c04dff;
}
.confetti {
  position: absolute;
  top: 55%;
  width: 6px;
  height: 6px;
  animation: confetti 2.4s ease-out forwards;
}
.c0 {
  background: #ffd34d;
}
.c1 {
  background: #4cd6a0;
}
.c2 {
  background: #c04dff;
}
.c3 {
  background: #ff4d8d;
}
@keyframes confetti {
  0% {
    transform: translateY(0) rotate(0);
    opacity: 1;
  }
  100% {
    transform: translateY(60vh) rotate(540deg);
    opacity: 0;
  }
}
@keyframes shake {
  10% {
    transform: translate(-6px, 3px);
  }
  30% {
    transform: translate(6px, -3px);
  }
  50% {
    transform: translate(-4px, 2px);
  }
  70% {
    transform: translate(3px, -2px);
  }
}
@keyframes glitch {
  0% {
    transform: translate(0);
  }
  50% {
    transform: translate(-3px, 1px);
    filter: hue-rotate(40deg);
  }
  100% {
    transform: translate(3px, -1px);
  }
}
.bar {
  position: absolute;
  left: 0;
  right: 0;
  height: 9vh;
  background: #000;
  z-index: 3;
  animation: bar 1.4s ease-out both;
}
.bar.top {
  top: 0;
}
.bar.bottom {
  bottom: 0;
}
.vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, transparent 55%, rgb(0 0 0 / 0.75) 130%);
  pointer-events: none;
}
.stars {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.stars i {
  position: absolute;
  background: #fff;
  border-radius: 50%;
  opacity: 0;
  animation: star 5s ease-in-out infinite;
}
.ring {
  position: absolute;
  left: 50%;
  top: 48%;
  width: 20px;
  height: 20px;
  margin: -10px;
  border: 2px solid #c04dff;
  border-radius: 50%;
  pointer-events: none;
  animation: ring 1.3s ease-out forwards;
}
.scene {
  animation: pushin 12s linear both;
}
.scene > * {
  animation: rise 0.9s ease-out both;
}
.feed {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: min(440px, 88vw);
  text-align: left;
}
.feed li {
  display: flex;
  flex-direction: column;
  gap: 1px;
  border-left: 2px solid #ff4d8d;
  background: rgb(255 255 255 / 0.04);
  padding: 5px 10px;
  font-family: system-ui, sans-serif;
  font-size: clamp(11px, 1.8vw, 13px);
  opacity: 0;
  transform: translateX(-12px);
  transition: 0.4s;
}
.feed li.in {
  opacity: 1;
  transform: none;
}
.feed b {
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #ff4d8d;
}
.angry {
  font-size: clamp(26px, 6vw, 44px);
  color: #ff4d8d;
  font-variant-numeric: tabular-nums;
}
.sub {
  opacity: 0;
  transition: opacity 1s;
}
.sub.in {
  opacity: 1;
}
.hope {
  color: #4cd6a0;
  font-variant-numeric: tabular-nums;
}
.title {
  position: relative;
  text-shadow:
    -3px 0 rgb(255 77 141 / 0.7),
    3px 0 rgb(76 214 160 / 0.7);
  animation: titleglow 2.6s ease-in-out infinite alternate;
}
@keyframes bar {
  from {
    transform: scaleY(0);
    transform-origin: top;
  }
}
@keyframes star {
  0%,
  100% {
    opacity: 0;
  }
  50% {
    opacity: 0.7;
  }
}
@keyframes ring {
  to {
    transform: scale(60);
    opacity: 0;
  }
}
@keyframes pushin {
  from {
    transform: scale(1);
  }
  to {
    transform: scale(1.06);
  }
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}
@keyframes titleglow {
  to {
    text-shadow:
      -5px 0 rgb(255 77 141 / 0.8),
      5px 0 rgb(76 214 160 / 0.8),
      0 0 40px rgb(192 77 255 / 0.9);
  }
}
@media (prefers-reduced-motion: reduce) {
  .stars i,
  .scene,
  .scene > *,
  .title,
  .bar,
  .ring {
    animation: none;
  }
}
</style>
