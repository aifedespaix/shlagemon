<script setup lang="ts">
import { ANTHEM_BARS } from '~/utils/anomalyScore'

/** La fête : fanfare en majeur, tous les Shlagémons dansent, les slogans s'enchaînent. */
/** Durée de chaque slogan, en temps : le temps de le lire, pas plus. */
const SLOGAN_BEATS = [4, 3, 4, 2, 2, 2, 3]
const COLORS = [
  '#ffd23f',
  '#2fd597',
  '#ff3d7f',
  '#b83dff',
  '#35d0ff',
  '#fff',
]

const { t } = useI18n()
const { score, landscape, crew, heroName, burst, shake, next, at } = useAnomalyScene()

const slogan = ref(0)
const words = computed(() => t(`components.anomaly.Reveal.party.s${slogan.value}`))
const ended = ref(false)
const rows = computed(() => {
  const size = landscape.value
    ? 9
    : 5
  return [0, 1, 2].map(row => crew.value.slice(1 + row * size, 1 + (row + 1) * size))
})
const confetti = Array.from({ length: 70 }, (_, i) => ({
  left: `${(i * 61) % 100}%`,
  background: COLORS[i % COLORS.length],
  animationDelay: `${-(i * 0.37) % 4}s`,
  animationDuration: `${2.6 + (i % 5) * 0.4}s`,
}))

onMounted(() => {
  score.anthem()
  burst('#ffd23f')
  shake()
  let beat = 0
  SLOGAN_BEATS.forEach((beats, i) => {
    if (i) {
      at(beat, () => {
        slogan.value = i
        burst(COLORS[i % 5])
      })
    }
    beat += beats
  })
  at(ANTHEM_BARS * 4, () => {
    ended.value = true
    burst()
    shake()
  })
  // On coupe net sur l'accord : la suite se passe dans le noir.
  at(ANTHEM_BARS * 4 + 2, next)
})
</script>

<template>
  <div class="anomaly-scene party" :class="{ ended, tall: !landscape }" :style="{ '--a': COLORS[slogan % 5], '--b': COLORS[(slogan + 1) % 5] }">
    <i class="sun" aria-hidden="true" />
    <h2 :key="slogan" class="anomaly-heavy slogan anomaly-slam" :class="{ long: words.length > 20 }" aria-live="polite">
      <AnomalyWords :text="words" />
    </h2>
    <div class="floor" aria-hidden="true">
      <div v-for="(row, r) in rows" :key="r" class="row" :class="`row-${r}`">
        <span v-for="(mon, i) in row" :key="mon.id" :class="{ off: (i + r) % 2 }">
          <ShlagemonImage :id="mon.id" :shiny="mon.shiny" :ultra="mon.ultra" />
        </span>
      </div>
      <div class="hands">
        <AnomalyFist v-for="i in landscape ? 14 : 8" :key="i" :class="{ off: i % 2 }" />
      </div>
    </div>
    <div class="star">
      <ShlagemonImage :id="crew[0].id" :alt="heroName" :shiny="crew[0].shiny" :ultra="crew[0].ultra" />
    </div>
    <i v-for="(style, i) in confetti" :key="i" class="confetti" data-motion-only :style="style" />
  </div>
</template>

<style scoped>
.party {
  justify-content: flex-start;
  background: var(--a);
}
.sun {
  position: absolute;
  inset: -40cqmax;
  background: repeating-conic-gradient(var(--b) 0 9deg, transparent 9deg 18deg);
  animation: spin 14s linear infinite;
}
.slogan {
  position: relative;
  z-index: 5;
  margin-top: 3cqh;
  font-size: min(15cqw, 20cqh);
  color: #fff;
  text-shadow:
    1.2cqmin 1.2cqmin 0 #000,
    -0.5cqmin -0.5cqmin 0 #000,
    0.5cqmin -0.5cqmin 0 #000,
    -0.5cqmin 0.5cqmin 0 #000;
  rotate: -3deg;
}
.slogan.long {
  max-width: 94cqw;
  font-size: min(10.5cqw, 13cqh);
  text-wrap: balance;
}
.floor {
  position: absolute;
  inset: auto -3cqw 0;
  height: 62cqh;
}
.row {
  position: absolute;
  left: 0;
  right: 0;
  display: flex;
  justify-content: space-around;
}
.row span,
.hands svg {
  animation: dance calc(var(--beat) / 2) cubic-bezier(0.3, 0, 0.4, 1) infinite alternate;
}
.row .off,
.hands .off {
  animation-delay: calc(var(--beat) / -2);
}
.row span {
  width: 24cqmin;
  height: 24cqmin;
}
.row-0 {
  bottom: 38cqh;
  scale: 0.8;
}
.row-1 {
  bottom: 23cqh;
}
.row-2 {
  bottom: 6cqh;
  scale: 1.1;
}
.hands {
  position: absolute;
  inset: auto 0 -6cqmin;
  display: flex;
  justify-content: space-around;
}
.hands svg {
  width: 13cqmin;
}
.star {
  position: absolute;
  z-index: 4;
  left: 50%;
  bottom: 8cqh;
  width: 58cqmin;
  height: 58cqmin;
  margin-left: -29cqmin;
  filter: drop-shadow(1.4cqmin 1.4cqmin 0 #000);
  animation: jump var(--beat) cubic-bezier(0.3, 0, 0.5, 1) infinite;
}
.confetti {
  position: absolute;
  z-index: 6;
  top: -4cqh;
  width: 1.8cqmin;
  height: 3cqmin;
  border: 1px solid #000;
  animation: rain 3s linear infinite;
}
.ended * {
  animation-play-state: paused;
}
.ended .star {
  scale: 1.25;
}
.tall .row span {
  width: 32cqmin;
  height: 32cqmin;
}
.tall .slogan {
  margin-top: 6cqh;
}
.tall .star {
  bottom: 12cqh;
  width: 80cqmin;
  height: 80cqmin;
  margin-left: -40cqmin;
}
.tall .row-0 {
  bottom: 48cqh;
}
.tall .row-1 {
  bottom: 30cqh;
}
.hands svg:nth-child(3n) {
  --fist: #ffd23f;
  --fist-shade: #c4930f;
}
.hands svg:nth-child(3n + 1) {
  --fist: #8b5a3c;
  --fist-shade: #5e3820;
}
.hands svg:nth-child(4n) {
  --fist: #ff7fae;
  --fist-shade: #c23f74;
}
@keyframes spin {
  to {
    rotate: 1turn;
  }
}
@keyframes dance {
  from {
    transform: translateY(1.4cqmin) scale(1.06, 0.92) rotate(-7deg);
  }
  to {
    transform: translateY(-4.5cqmin) scale(0.96, 1.05) rotate(7deg);
  }
}
@keyframes jump {
  0%,
  100% {
    transform: scale(1.1, 0.88);
  }
  50% {
    transform: translateY(-14cqmin) scale(0.95, 1.07);
  }
}
@keyframes rain {
  to {
    transform: translateY(112cqh) rotate(900deg);
  }
}
</style>
