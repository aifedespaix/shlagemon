<script setup lang="ts">
import { BEAT_SECONDS } from '~/utils/anomalyScore'
import { vibrate } from '~/utils/haptics'
import FinaleVirus from '../Virus.vue'

/**
 * La maladie envahit une copie de l'écran de jeu, puis passe le bord : la barre
 * du téléphone vire au violet, l'appareil vibre, l'onglet change de nom.
 */
const NAV = [
  'quests',
  'dex',
  'map',
  'bag',
  'notifs',
] as const
const ICONS = [
  'i-carbon-trophy',
  'i-carbon-mobile',
  'i-carbon-map',
  'i-carbon-portfolio',
  'i-carbon-notification',
]

const { t } = useI18n()
const { score, crew, heroName, burst, shake, next, at, every } = useAnomalyScene()
const key = (k: string) => t(`components.finale.Cinematic.breakout.${k}`)

const step = ref(0)
const spot = ref({ x: 0.8, y: 0.05, size: 0.4 })
const message = ref('')
const clean = ref(false)
const outside = computed(() => step.value >= 8 && !clean.value)
const sick = computed(() => step.value >= 1 && step.value < 8 && !clean.value)
const title = typeof document === 'undefined'
  ? ''
  : document.title
const themeMeta = typeof document === 'undefined'
  ? null
  : document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
const theme = themeMeta?.content ?? ''

function move(x: number, y: number, size = 1) {
  spot.value = { x, y, size }
}
function squeal() {
  score.tone(79, 0.18, { type: 'sawtooth', vol: 0.14, to: 100 })
  score.tone(98, 0.2, {
    type: 'triangle',
    vol: 0.1,
    to: 71,
    wet: 0.4,
  }, 0.12)
}
function glitch() {
  for (let i = 0; i < 9; i++)
    score.tone(48 + (i * 17) % 50, 0.04, { type: 'square', vol: 0.1 }, i * 0.035)
  score.noise(0.3, 0.2, 5000, 'highpass')
}
function stomp(at = 0) {
  score.kick(0.7, at)
  score.snare(0.18, at)
}
function buzz() {
  for (const delay of [0, 0.42]) {
    score.tone(39, 0.34, { type: 'square', vol: 0.3, cutoff: 700 }, delay)
    score.tone(39.6, 0.34, { vol: 0.24, cutoff: 900 }, delay)
  }
}
/** L'hymne de la fête, qui se désaccorde puis pourrit. */
function rotten() {
  const melody = [
    74,
    78,
    81,
    86,
    81,
    86,
    90,
    88,
    86,
    83,
    86,
    81,
    78,
    81,
    74,
    73,
    74,
    77,
    80,
    85,
  ]
  let time = 0
  melody.forEach((midi, i) => {
    const sickness = Math.max(0, i - 6) / 14
    score.tone(midi - sickness * 3, 0.26, {
      type: 'square',
      vol: 0.11,
      to: midi - sickness * 6,
      wet: 0.3,
    }, time)
    score.tone(midi - 12 + sickness * 1.3, 0.26, { vol: 0.07, cutoff: 1500 }, time)
    if (i % 2 === 0)
      score.kick(0.5, time)
    else
      score.snare(0.16, time)
    time += 0.21 * (1 + sickness * 0.4)
  })
}

function touch() {
  squeal()
  shake()
  vibrate(40)
  move(Math.random(), 0.1 + Math.random() * 0.7, spot.value.size)
}

/** Chaque étape : [temps de la scène, en secondes, ce qui se passe]. */
const CUES: Array<[number, () => void]> = [
  [0, rotten],
  [
    1.8,
    () => {
      step.value = 1
      glitch()
      shake()
      move(0.55, 0.3, 1.1)
      squeal()
    },
  ],
  [
    3.4,
    () => {
      step.value = 2
      move(0, 0, 1)
      glitch()
    },
  ],
  [
    4.8,
    () => {
      step.value = 3
      move(0.6, 0, 1)
      stomp()
    },
  ],
  [
    6,
    () => {
      step.value = 4
      message.value = key('marching')
      move(0.4, 0.9, 1.15)
      for (let i = 0; i < 14; i++)
        stomp(i * 0.5)
    },
  ],
  [
    8.8,
    () => {
      step.value = 5
      message.value = ''
      move(0.65, 0.5, 1.2)
      squeal()
      stomp()
      shake()
    },
  ],
  [
    9.8,
    () => {
      step.value = 6
      move(0.15, 0.55, 1.25)
      glitch()
      shake()
    },
  ],
  [
    11,
    () => {
      message.value = key('hold')
      move(0.5, 0.4, 1.5)
      squeal()
    },
  ],
  [
    12.8,
    () => move(0.05, 0.2, 1.5),
  ],
  [
    14,
    () => {
      step.value = 7
      message.value = key('late')
      move(0.7, 0.15, 1.7)
      squeal()
      score.riser(4)
    },
  ],
  [
    16,
    () => {
      message.value = ''
      move(0.5, 0, 2)
      score.noise(1.1, 0.35, 4000, 'bandpass')
      score.tone(46, 1.1, { vol: 0.16, to: 94, wet: 0.6 })
    },
  ],
  [
    17,
    () => {
      step.value = 8
      move(0.5, -0.6, 0.6)
      burst()
      shake()
      buzz()
      vibrate([350, 120, 350])
      document.title = key('outside')
      themeMeta?.setAttribute('content', '#7c2ae8')
    },
  ],
  // Tout redevient propre d'un coup : silence.
  [
    19.4,
    () => {
      clean.value = true
      score.cut()
    },
  ],
  [22.4, next],
]

onMounted(() => {
  CUES.forEach(([seconds, fn]) => at(seconds / BEAT_SECONDS, fn))
  every(520, () => {
    if (sick.value && step.value >= 4)
      score.tone(31, 0.2, { type: 'square', vol: 0.12, cutoff: 400 })
  })
})
onBeforeUnmount(() => {
  document.title = title
  themeMeta?.setAttribute('content', theme)
})
</script>

<template>
  <div class="anomaly-scene breakout" :class="[`step-${clean ? 0 : step}`, { sick, march: sick && step >= 4 }]">
    <div class="statusbar" :class="{ on: outside || clean }">
      <span>{{ outside || clean ? key('outside') : '' }}</span>
    </div>
    <div class="game">
      <div class="header">
        <span class="pill" :class="{ taken: sick && step >= 2 }">{{ sick && step >= 2 ? key('money') : '10 M' }}</span>
        <span class="pill" :class="{ taken: sick && step >= 3 }">{{ sick && step >= 3 ? key('purs') : '4,2 K' }}</span>
        <span class="grow" />
        <span class="badge" :class="{ beat: sick, scar: clean }"><FinaleVirus /></span>
      </div>
      <div class="board">
        <div class="card enemy">
          {{ key('enemy') }}<i class="bar"><i style="width: 0" /></i>
        </div>
        <div class="merdant">
          <CharacterImage id="prof-merdant" :alt="t('components.finale.Cinematic.whoMerdant')" />
        </div>
        <div class="mine">
          <ShlagemonImage :id="crew[0].id" :shiny="crew[0].shiny" :ultra="crew[0].ultra" />
        </div>
        <div class="card me">
          {{ heroName }}<i class="bar"><i style="width: 34%" /></i>
        </div>
        <div class="win">
          {{ key('win') }}
        </div>
        <template v-if="sick">
          <p v-if="step >= 5" class="stamp good anomaly-slam">
            {{ key('good') }}
          </p>
          <p v-if="step >= 6" class="stamp others anomaly-slam">
            {{ key('others') }}
          </p>
        </template>
      </div>
      <div class="nav">
        <span v-for="(item, i) in NAV" :key="item">
          <i :class="ICONS[i]" aria-hidden="true" />{{ sick && step >= 4 ? key('march') : key(`nav.${item}`) }}
        </span>
      </div>
    </div>
    <div v-if="!clean && step >= 1" class="track">
      <button type="button" class="spore" :style="{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%`, transform: `scale(${spot.size})` }" :aria-label="key('hold')" @pointerdown.prevent="touch">
        <FinaleVirus />
      </button>
    </div>
    <p v-if="message && !clean" :key="message" class="message anomaly-slam">
      {{ message }}
    </p>
  </div>
</template>

<style scoped>
.breakout {
  gap: 0;
  padding: 0;
  background: #07060b;
}
.statusbar {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: calc(30px + env(safe-area-inset-top));
  padding-top: env(safe-area-inset-top);
  font-weight: 800;
  font-size: 13px;
  transition: background 0.2s;
}
.statusbar.on {
  background: #7c2ae8;
}
/* La copie du jeu : même agencement que l'écran de combat. */
.game {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: min(100%, 900px);
  min-height: 0;
  overflow: hidden;
  background: #f4f4f6;
  color: #17171c;
}
:global(html.dark .breakout .game) {
  background: #111118;
  color: #ececf2;
}
.header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 64px;
}
.grow {
  flex: 1;
}
.pill {
  padding: 4px 12px;
  border: 1px solid #88889955;
  border-radius: 99px;
  font-weight: 800;
  font-size: 14px;
  white-space: nowrap;
}
.pill.taken {
  border-color: #7c2ae8;
  background: #7c2ae8;
  color: #fff;
}
.badge {
  width: 34px;
  height: 34px;
  padding: 3px;
  border-radius: 10px;
}
.badge.beat {
  animation: beat 0.42s infinite;
}
.badge.scar {
  filter: grayscale(1);
  opacity: 0.6;
}
.board {
  position: relative;
  flex: 1;
  min-height: 0;
  margin: 8px;
  border: 1px solid #88889955;
  border-radius: 14px;
}
.card {
  position: absolute;
  width: min(52%, 340px);
  padding: 8px 10px;
  border: 2px solid;
  border-radius: 12px;
  font-weight: 800;
  font-size: 14px;
  text-align: left;
}
.enemy {
  top: 10px;
  left: 10px;
  border-color: #e0403c;
}
.me {
  right: 10px;
  bottom: 62px;
  border-color: #2f7de1;
}
.bar {
  display: block;
  height: 8px;
  margin-top: 6px;
  overflow: hidden;
  border-radius: 4px;
  background: #88889933;
}
.bar i {
  display: block;
  height: 100%;
  background: #2f7de1;
}
.merdant {
  position: absolute;
  top: 16%;
  right: 4%;
  width: 40%;
  height: 34%;
  filter: grayscale(0.8);
  transform: rotate(9deg);
  transform-origin: bottom;
}
.mine {
  position: absolute;
  bottom: 60px;
  left: 3%;
  width: 42%;
  height: 32%;
}
.win {
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 10px;
  display: grid;
  place-items: center;
  height: 40px;
  border-radius: 10px;
  background: #7c2ae8;
  color: #fff;
  font-weight: 800;
}
.stamp {
  position: absolute;
  z-index: 2;
  padding: 0.2em 0.6em;
  background: #7c2ae8;
  color: #fff;
  font-family: var(--poster);
  font-size: max(20px, 5cqmin);
  rotate: -8deg;
}
.good {
  top: 24%;
  left: 8%;
}
.others {
  right: 6%;
  bottom: 24%;
}
.nav {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  padding: 8px 0 calc(10px + env(safe-area-inset-bottom));
  border-top: 1px solid #88889955;
  font-weight: 600;
  font-size: 12px;
}
.nav span {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}
.nav i {
  width: 24px;
  height: 24px;
}
.march :is(.nav span, .pill, .card) {
  color: #9b30f0;
  animation: march 0.5s steps(2) infinite;
}
.march .pill.taken {
  color: #fff;
}
.sick .game {
  filter: saturate(1.5) hue-rotate(8deg);
}
.track {
  --size: 22cqmin;
  position: absolute;
  inset: 40px var(--size) var(--size) 0;
  z-index: 5;
  pointer-events: none;
}
.spore {
  position: absolute;
  width: var(--size);
  height: var(--size);
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  pointer-events: auto;
  touch-action: manipulation;
  transition:
    left 0.5s cubic-bezier(0.3, 1.6, 0.5, 1),
    top 0.5s cubic-bezier(0.3, 1.6, 0.5, 1),
    transform 0.5s;
}
.spore svg {
  width: 100%;
  height: 100%;
}
.message {
  position: absolute;
  z-index: 6;
  top: 40%;
  left: 14px;
  right: 14px;
  max-width: 560px;
  margin: auto;
  padding: 0.6em 0.8em;
  border-radius: 12px;
  background: #000;
  color: #fff;
  font-family: var(--poster);
  font-size: max(20px, 5cqmin);
}
@keyframes beat {
  50% {
    transform: scale(1.3);
    background: #7c2ae8;
  }
}
@keyframes march {
  50% {
    transform: translateY(-6px);
  }
}
</style>
