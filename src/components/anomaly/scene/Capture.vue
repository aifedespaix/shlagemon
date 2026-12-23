<script setup lang="ts">
import { allShlagemons } from '~/data/shlagemons'

/**
 * Le Shlagédex se remplit case par case, il n'en manque qu'une : on plonge
 * dedans, Mairiousse sort de l'ombre, la Shlagéball part, trois secousses,
 * complet. Et la fête s'enraye.
 */
const LAST = 'mairiousse'
const FILL_BEATS = 5
const CONFETTI_COLORS = [
  '#ffd23f',
  '#2fd597',
  '#b83dff',
  '#ff3d7f',
]

const { t } = useI18n()
const { score, reduced, landscape, burst, shake, impact, next, at, ramp, tick } = useAnomalyScene()

const total = allShlagemons.length
const others = allShlagemons.filter(mon => mon.id !== LAST)

const lit = ref(0)
/** grille → trou → plongée → ombre → révélé → ball lancée → prise → complet → coupé */
const step = ref<'grid' | 'missing' | 'dive' | 'shadow' | 'reveal' | 'throw' | 'caught' | 'full' | 'broken'>('grid')
const shakes = ref(0)
const zoom = ref<Record<string, string>>({})
const grid = ref<HTMLElement | null>(null)
const inGrid = computed(() => ['grid', 'missing', 'dive'].includes(step.value))
const hasBall = computed(() => step.value === 'throw' || step.value === 'caught')
const confetti = Array.from({ length: 90 }, (_, i) => {
  const angle = Math.random() * Math.PI * 2
  const distance = 20 + Math.random() * 60
  return {
    '--x': `${Math.cos(angle) * distance}cqw`,
    '--y': `${Math.sin(angle) * distance + 35}cqh`,
    '--r': `${distance * 20}deg`,
    'background': CONFETTI_COLORS[i % 4],
  }
})

/** Agrandit la grille en gardant la dernière case au centre de l'écran. */
function dive() {
  const box = grid.value
  const cell = box?.lastElementChild
  const view = box?.parentElement
  if (!box || !cell || !view)
    return
  const g = box.getBoundingClientRect()
  const c = cell.getBoundingClientRect()
  const v = view.getBoundingClientRect()
  const cx = c.x + c.width / 2
  const cy = c.y + c.height / 2
  zoom.value = {
    transformOrigin: `${cx - g.x}px ${cy - g.y}px`,
    transform: `translate(${v.x + v.width / 2 - cx}px, ${v.y + v.height / 2 - cy}px) scale(6)`,
  }
}

onMounted(() => {
  // Les cases s'allument en vague, de plus en plus vite, une note chacune.
  let played = 0
  ramp(FILL_BEATS, (p) => {
    lit.value = Math.round(others.length * p ** 2)
    if (lit.value - played > 4) {
      played = lit.value
      score.tone(50 + lit.value / 6, 0.12, { type: 'square', vol: 0.07 })
    }
  })
  at(6, () => {
    step.value = 'missing'
    score.kick(0.8)
    shake()
    tick(t('components.anomaly.Reveal.capture.missing'))
  })
  for (let b = 6; b < 10; b++) {
    at(b, () => {
      score.kick(0.4)
      score.kick(0.25, 0.2)
    })
  }
  at(8.4, () => {
    step.value = 'dive'
    dive()
    score.riser(1.8)
  })
  at(10, () => {
    step.value = 'shadow'
    burst('#000')
    impact()
    score.tone(26, 5, { vol: 0.08, attack: 2, cutoff: 300 })
  })
  at(12.5, () => {
    step.value = 'reveal'
    burst('#ffd23f')
    impact()
    ;[62, 69, 70, 69].forEach((m, i) => score.tone(m + 12, 0.85, { vol: 0.1, cutoff: 3000, wet: 0.6 }, i * 0.625))
  })
  at(16, () => {
    step.value = 'throw'
    score.noise(0.9, 0.2, 1200, 'bandpass')
    score.tone(50, 0.9, { type: 'triangle', vol: 0.12, to: 74 })
  })
  at(17.5, () => {
    step.value = 'caught'
    burst('#ff3d7f')
    score.tone(84, 0.3, { type: 'square', vol: 0.14, to: 40 })
    score.kick(0.6)
  })
  ;[19, 20.5, 22].forEach((b, i) => at(b, () => {
    shakes.value = i + 1
    score.tone(45 + i * 4, 0.2, { type: 'square', vol: 0.2 })
    score.kick(0.4)
  }))
  at(23.5, () => {
    step.value = 'full'
    burst('#ffd23f')
    shake()
    score.kick(0.8)
    score.clap(0.3)
    score.chant(69, 0.5, 0.12, 'hey')
    ;[62, 66, 69, 74, 78].forEach((m, i) => score.tone(m, 1.3, {
      type: 'square',
      vol: 0.09,
      cutoff: 3500,
      wet: 0.5,
    }, i * 0.09))
  })
  // La fête s'enraye comme un disque qu'on freine.
  at(26.5, () => {
    step.value = 'broken'
    score.tone(74, 1.6, { vol: 0.12, to: 26, cutoff: 1500 })
    score.tone(69, 1.6, { vol: 0.1, to: 21, cutoff: 1200 })
    score.noise(0.3, 0.3, 3000)
  })
  at(29, next)
})
</script>

<template>
  <div class="anomaly-scene capture" :class="`is-${step}`">
    <template v-if="inGrid">
      <p :key="step === 'grid' ? 0 : 1" class="anomaly-kicker label" :class="{ 'anomaly-slam missing': step !== 'grid' }">
        {{ step === 'grid' ? t('components.anomaly.Reveal.capture.dex') : t('components.anomaly.Reveal.capture.missing') }}
      </p>
      <p class="anomaly-heavy count">
        {{ lit }} / {{ total }}
      </p>
      <div ref="grid" class="grid" :class="{ tall: !landscape }" :style="zoom" aria-hidden="true">
        <span v-for="(mon, i) in others" :key="mon.id" class="cell" :class="{ on: i < lit }">
          <AnomalyMini v-if="i < lit" :id="mon.id" />
        </span>
        <span class="cell last">{{ total }}</span>
      </div>
    </template>

    <template v-else>
      <i class="sun" data-motion-only aria-hidden="true" />
      <p class="anomaly-kicker">
        {{ t('components.anomaly.Reveal.capture.last', { n: total }) }}
      </p>
      <div class="star" :class="{ dark: step === 'shadow', gone: step === 'caught' }">
        <ShlagemonImage :id="LAST" shiny />
      </div>
      <div v-if="hasBall" :key="shakes" class="ball" :class="step === 'throw' ? 'thrown' : { shaken: shakes }">
        <BallIcon class="h-full w-full" />
      </div>
      <p :key="`${step}${shakes}`" class="anomaly-heavy name" :class="{ 'anomaly-slam': step !== 'throw' && step !== 'broken' }">
        <template v-if="step === 'shadow'">
          {{ t('components.anomaly.Reveal.capture.unknown') }}
        </template>
        <template v-else-if="step === 'reveal' || step === 'throw'">
          Mairiousse
        </template>
        <template v-else-if="step === 'caught'">
          {{ '• '.repeat(shakes) || '…' }}
        </template>
        <template v-else>
          {{ total }} / {{ total }}
        </template>
      </p>
      <p class="anomaly-say done" aria-live="polite">
        {{ step === 'full' ? t('components.anomaly.Reveal.capture.done') : step === 'broken' ? t('components.anomaly.Reveal.capture.wait') : ' ' }}
      </p>
      <template v-if="step === 'full' && !reduced">
        <i v-for="(style, i) in confetti" :key="i" class="confetti" :style="style" />
      </template>
    </template>
  </div>
</template>

<style scoped>
.capture {
  gap: 1.6cqmin;
}
.label.missing {
  font-size: max(16px, 4cqmin);
  letter-spacing: 0.08em;
}
.count {
  font-size: 8cqmin;
  font-variant-numeric: tabular-nums;
}
.is-missing .count {
  color: var(--yellow);
}
.is-dive .label,
.is-dive .count {
  opacity: 0;
}
.grid {
  display: grid;
  grid-template-columns: repeat(17, 1fr);
  gap: 2px;
  width: min(94cqw, 118cqh);
  transition: transform 1s cubic-bezier(0.7, 0, 0.2, 1);
}
.grid.tall {
  grid-template-columns: repeat(10, 1fr);
  width: min(94cqw, 50cqh);
}
.cell {
  position: relative;
  aspect-ratio: 1;
  min-width: 0;
  border-radius: 3px;
  background: #1b1824;
}
.cell.on {
  background: #2c2540;
}
.cell.on > * {
  animation: anomaly-pop 0.25s both;
}
.cell.last {
  z-index: 2;
  display: grid;
  place-items: center;
  outline: 2px solid var(--yellow);
  background: #000;
  color: var(--yellow);
  font-weight: 900;
  font-size: max(9px, 2.4cqmin);
}
.is-missing .cell.last,
.is-dive .cell.last {
  animation: blink 0.5s steps(2) infinite;
}
.is-missing .cell.on {
  opacity: 0.35;
  transition: opacity 0.4s;
}
.sun {
  position: absolute;
  inset: -30cqmax;
  background: repeating-conic-gradient(#ffd23f22 0 8deg, transparent 8deg 20deg);
  animation: spin 30s linear infinite;
}
.is-shadow .sun,
.is-broken .sun {
  opacity: 0;
}
.star {
  position: relative;
  width: 56cqmin;
  height: 56cqmin;
  transition: transform 0.2s ease-in;
  animation: float 2.5s ease-in-out infinite;
}
.star.dark :deep(img) {
  filter: brightness(0) drop-shadow(0 0 2cqmin var(--yellow));
}
.star.gone {
  transform: scale(0);
  animation: none;
}
.is-broken .star :deep(img) {
  filter: grayscale(1) contrast(1.4);
}
.ball {
  position: absolute;
  left: 50%;
  top: 46%;
  z-index: 3;
  width: 22cqmin;
  height: 22cqmin;
  margin: -11cqmin;
}
.ball.thrown {
  animation: throw 0.94s ease-in both;
}
.ball.shaken {
  animation: rattle 0.5s ease-in-out;
}
.name {
  position: relative;
  min-height: 1em;
  font-size: 11cqmin;
  color: var(--yellow);
}
.is-shadow .name {
  color: var(--ink);
}
.is-broken .name {
  color: var(--violet);
  text-decoration: line-through;
  animation: broken 0.15s steps(2) 8;
}
.done {
  position: relative;
  min-height: 1.4em;
}
.confetti {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 1.4cqmin;
  height: 2.4cqmin;
  animation: confetti 1.8s cubic-bezier(0.1, 0.7, 0.6, 1) forwards;
}
@keyframes blink {
  50% {
    background: var(--yellow);
    color: #000;
  }
}
@keyframes spin {
  to {
    rotate: 1turn;
  }
}
@keyframes float {
  50% {
    translate: 0 -2cqmin;
  }
}
@keyframes throw {
  from {
    transform: translate(-60cqw, 45cqh) rotate(-900deg) scale(1.6);
  }
  55% {
    transform: translate(-20cqw, -34cqh) rotate(-400deg) scale(1.3);
  }
}
@keyframes rattle {
  25% {
    transform: translateX(-4cqmin) rotate(-32deg);
  }
  75% {
    transform: translateX(4cqmin) rotate(32deg);
  }
}
@keyframes broken {
  50% {
    transform: translate(1cqmin, -0.6cqmin);
    filter: invert(1);
  }
}
@keyframes confetti {
  to {
    transform: translate(var(--x), var(--y)) rotate(var(--r));
    opacity: 0;
  }
}
</style>
