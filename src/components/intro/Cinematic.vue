<script setup lang="ts">
import cacanus from '~/data/shlagemons/20-25/cacanus'
import rhinofaringite from '~/data/shlagemons/80-85/rhinofaringite'
import coloscopie from '~/data/shlagemons/evolutions/coloscopie'
import raichiotte from '~/data/shlagemons/evolutions/raichiotte'
import { FAST_BEAT, playFairytale, playPortrait, playStampede, playSuspense, playTitle } from '~/utils/introScore'
import '../anomaly/stage.css'
import '../finale/finale.css'

/**
 * Cinématique d'ouverture d'une nouvelle partie, environ vingt-cinq secondes :
 * un conte mielleux sur des « créatures ultra mignonnes » que leurs noms et
 * leurs têtes démentent (le texte, lui, ne le dit jamais franchement), la
 * débandade, la Shlagéball qui désigne le joueur, puis le titre. Elle ne dit
 * rien de l'histoire. Aucun geste à faire
 * pendant qu'elle joue, et un seul toucher la passe.
 *
 * Le navigateur bloque le son tant que le joueur n'a rien touché : en arrivant
 * directement sur le jeu, elle attend donc qu'il touche la ball.
 */
const emit = defineEmits<{ (e: 'done', id: string): void }>()

const { t } = useI18n()
const reduced = useReducedMotion()
const score = useAnomalyScore({ precompute: false })
const mounted = useMounted()

/** Les « mignonnes » présentées une à une, puis toutes celles de la mêlée. */
const CUTIES = [
  raichiotte,
  cacanus,
  rhinofaringite,
  coloscopie,
]
const PORTRAIT_SECONDS = 2.3
const CROWD = [
  'pikachiant',
  'racaillou',
  'raichiotte',
  'chenipaon',
  'taupicouze',
  'jeunebelette',
  'soporifiak',
  'macho',
  'tatacool',
  'mewteub',
  'grosseflemme',
  'alakalbar',
]

/** Actes, avec leur durée en secondes. */
const ACTS = [
  { id: 'tale', seconds: 4.4 },
  { id: 'cuties', seconds: CUTIES.length * PORTRAIT_SECONDS },
  { id: 'crowd', seconds: CROWD.length * FAST_BEAT / 2 + FAST_BEAT * 3 },
  { id: 'chosen', seconds: 4.6 },
  { id: 'title', seconds: 4.4 },
] as const
type Act = typeof ACTS[number]['id']

const act = ref<Act | 'gate'>('gate')
/** Secondes écoulées dans l'acte : l'horloge s'arrête quand l'onglet est caché. */
const elapsed = ref(0)
const portrait = computed(() => Math.min(CUTIES.length - 1, Math.floor(elapsed.value / PORTRAIT_SECONDS)))
const cutie = computed(() => CUTIES[portrait.value])
watch(portrait, i => act.value === 'cuties' && i > 0 && playPortrait(score, i))
const crowdCount = computed(() => Math.min(CROWD.length, 1 + Math.floor(elapsed.value / (FAST_BEAT / 2))))

function sound(id: Act) {
  if (id === 'tale')
    playFairytale(score)
  else if (id === 'cuties')
    playPortrait(score, 0)
  else if (id === 'crowd')
    playStampede(score, CROWD.length / 2 + 3)
  else if (id === 'chosen')
    playSuspense(score, ACTS[3].seconds)
  else if (id === 'title')
    playTitle(score)
}
function enter(id: Act) {
  score.cut()
  act.value = id
  elapsed.value = 0
  sound(id)
}

let finished = false
function finish() {
  if (finished)
    return
  finished = true
  score.stop(0.6)
  emit('done', 'intro')
}

const clock = useRafFn(({ delta }) => {
  if (act.value === 'gate')
    return
  elapsed.value += Math.min(delta, 100) / 1000
  const index = ACTS.findIndex(a => a.id === act.value)
  if (elapsed.value < ACTS[index].seconds)
    return
  if (index === ACTS.length - 1) {
    clock.pause()
    finish()
  }
  else {
    enter(ACTS[index + 1].id)
  }
})

const visibility = useDocumentVisibility()
watch(visibility, state => act.value !== 'gate' && score.hold(state === 'hidden'))

function start() {
  if (act.value !== 'gate')
    return
  score.start()
  score.mix(-3, 0)
  enter('tale')
}

useBackLayer(finish)

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape')
    return
  e.preventDefault()
  e.stopImmediatePropagation()
  finish()
}

onMounted(() => {
  window.addEventListener('keydown', onKey, true)
  // Images chargées d'avance : une image en retard rate son temps.
  for (const id of [
    ...CUTIES.map(c => c.id),
    ...CROWD,
  ])
    new Image().src = `/shlagemons/${id}/${id}.webp`
  new Image().src = '/logo.webp'
  // Venu du menu, le joueur a déjà touché l'écran : la cinématique part seule.
  if (navigator.userActivation?.hasBeenActive)
    start()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true)
  score.stop(0.3)
})
</script>

<template>
  <Teleport v-if="mounted" to="body">
    <div
      class="anomaly-stage finale intro"
      role="dialog"
      aria-modal="true"
      :aria-label="t('components.intro.Cinematic.aria')"
      :data-act="act"
      @pointerdown="score.wake"
    >
      <button v-if="act === 'gate'" type="button" class="anomaly-scene gate" @click="start">
        <img class="ball wobble" src="/items/shlageball/shlageball.webp" alt="">
        <span class="anomaly-heavy tap">{{ t('components.intro.Cinematic.tap') }}</span>
      </button>

      <div v-else-if="act === 'tale'" class="anomaly-scene tale">
        <i v-for="n in 14" :key="n" class="sparkle" :style="{ left: `${(n * 37) % 100}%`, top: `${(n * 23) % 100}%`, animationDelay: `${n * 0.17}s` }" data-motion-only aria-hidden="true" />
        <div class="hills" aria-hidden="true" />
        <p class="story">
          <AnomalyWords :text="t('components.intro.Cinematic.tale.one')" :gap="0.16" />
        </p>
        <p v-if="elapsed > 1.9" class="story">
          <AnomalyWords :text="t('components.intro.Cinematic.tale.two')" :gap="0.16" />
        </p>
      </div>

      <div v-else-if="act === 'cuties'" class="anomaly-scene cuties">
        <i v-for="n in 10" :key="n" class="heart i-carbon-favorite-filled" :style="{ left: `${(n * 41) % 96}%`, animationDelay: `${n * 0.23}s` }" data-motion-only aria-hidden="true" />
        <div :key="cutie.id" class="cutie anomaly-pop">
          <ShlagemonImage :id="cutie.id" :alt="t(cutie.name)" />
        </div>
        <p :key="`n-${cutie.id}`" class="name anomaly-pop">
          {{ t(cutie.name) }}
        </p>
        <p class="story line">
          <AnomalyWords :text="t(`components.intro.Cinematic.cuties.${cutie.id}`)" :gap="0.1" />
        </p>
      </div>

      <div v-else-if="act === 'crowd'" class="anomaly-scene crowd">
        <div class="pile">
          <div v-for="(id, i) in CROWD.slice(0, crowdCount)" :key="id" class="one anomaly-pop" :style="{ '--tilt': `${(i % 5 - 2) * 7}deg` }">
            <ShlagemonImage :id="id" :alt="id" />
          </div>
        </div>
        <p class="anomaly-heavy word anomaly-slam">
          {{ t('components.intro.Cinematic.crowd') }}
        </p>
      </div>

      <div v-else-if="act === 'chosen'" class="anomaly-scene chosen">
        <p class="story">
          <AnomalyWords :text="t('components.intro.Cinematic.chosen.one')" :gap="0.13" />
        </p>
        <img class="ball fall" :class="{ wobble: elapsed > 1 }" src="/items/shlageball/shlageball.webp" alt="">
        <p class="anomaly-heavy you" :class="{ 'anomaly-slam': elapsed > 2.4, 'waiting': elapsed <= 2.4 }">
          {{ t('components.intro.Cinematic.chosen.two') }}
        </p>
      </div>

      <div v-else class="anomaly-scene title">
        <i class="rays" data-motion-only aria-hidden="true" />
        <i v-for="n in 24" :key="n" class="confetti" :style="{ left: `${n * 4.2 - 2}%`, animationDelay: `${(n * 7 % 20) / 20}s` }" data-motion-only aria-hidden="true" />
        <img class="logo anomaly-slam" src="/logo.webp" :alt="t('components.intro.Cinematic.logo')">
        <p v-if="elapsed > 1.1" class="anomaly-heavy motto anomaly-pop">
          {{ t('components.intro.Cinematic.motto') }}
        </p>
      </div>

      <i v-if="!reduced && (act === 'crowd' || act === 'title')" :key="act" class="flash" aria-hidden="true" />

      <button type="button" class="skip" @click="finish">
        {{ t('components.intro.Cinematic.skip') }}
        <span class="i-carbon-skip-forward-filled" aria-hidden="true" />
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.skip {
  position: absolute;
  right: calc(10px + env(safe-area-inset-right));
  top: calc(10px + env(safe-area-inset-top));
  z-index: 300;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 16px;
  border: 2px solid var(--ink);
  border-radius: 999px;
  background: #000;
  color: var(--ink);
  font-weight: 700;
  cursor: pointer;
}
.skip:focus-visible,
.gate:focus-visible {
  outline: 3px solid var(--yellow);
  outline-offset: -3px;
}
.gate {
  width: 100%;
  height: 100%;
  border: 0;
  background: var(--night);
  color: var(--ink);
  cursor: pointer;
}
.ball {
  width: 34cqmin;
  height: 34cqmin;
  object-fit: contain;
}
.wobble {
  animation: wobble 1.1s ease-in-out infinite;
}
.tap {
  font-size: 9cqmin;
}
.story {
  text-wrap: balance;
  z-index: 2;
  max-width: 20ch;
  min-height: 2.6em;
  font-family: var(--poster);
  font-size: 8.5cqmin;
  line-height: 1.2;
}
.tale {
  justify-content: flex-start;
  padding-top: 18cqh;
  background: linear-gradient(#8fd3ff, #ffd9ec 70%, #fff2c2);
  color: #4b2a66;
}
.hills {
  position: absolute;
  inset: auto -20% -12% -20%;
  height: 34%;
  background:
    radial-gradient(ellipse 46% 80% at 25% 100%, #7fd67a 98%, transparent),
    radial-gradient(ellipse 52% 95% at 74% 100%, #5cc46a 98%, transparent);
}
.sparkle {
  position: absolute;
  width: 2.4cqmin;
  height: 2.4cqmin;
  background: #fff;
  clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
  animation: twinkle 1.4s ease-in-out infinite both;
}
.rays {
  position: absolute;
  inset: -50%;
  background: repeating-conic-gradient(rgb(255 255 255 / 0.16) 0 9deg, transparent 9deg 18deg);
  animation: turn 9s linear infinite;
}
.cuties {
  background: radial-gradient(circle at 50% 36%, #fff 0, #ffd9ec 45%, #f7b6da);
  color: #4b2a66;
}
.heart {
  position: absolute;
  top: 100%;
  font-size: 4cqmin;
  color: #ff6fa8;
  animation: float 3s linear infinite both;
}
.cutie {
  position: relative;
  width: 70cqmin;
  height: 52cqmin;
}
.cutie :deep(img),
.one :deep(img) {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.name {
  z-index: 2;
  padding: 1cqmin 4cqmin;
  border-radius: 999px;
  background: #fff;
  color: #c2185b;
  font-family: var(--poster);
  font-size: 6.5cqmin;
}
.line {
  font-size: 7cqmin;
}
.word {
  position: relative;
  font-size: 15cqmin;
  color: #fff;
  text-shadow: 1cqmin 1cqmin 0 #000;
}
.crowd {
  background: #ffd23f;
}
.crowd .word {
  max-width: 17ch;
  text-wrap: balance;
  font-size: 9.5cqmin;
  line-height: 1.15;
}
.pile {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  width: min(92cqw, 66cqh);
  height: min(88cqw, 62cqh);
  grid-auto-rows: 25%;
}
.one {
  min-height: 0;
  rotate: var(--tilt);
}
.chosen .ball {
  width: 28cqmin;
  height: 28cqmin;
}
.chosen {
  background: radial-gradient(circle at 50% 50%, #2b1f4d, var(--night) 70%);
}
.fall {
  animation: drop 0.6s cubic-bezier(0.3, 0, 0.6, 1.4) both;
}
.fall.wobble {
  animation: wobble 0.8s ease-in-out infinite;
}
.you {
  text-wrap: balance;
  min-height: 2.2em;
  max-width: 16ch;
  font-size: 9.5cqmin;
  color: var(--yellow);
}
.waiting {
  visibility: hidden;
}
.title {
  background: #c92f14;
}
.logo {
  position: relative;
  width: min(88cqw, 110cqh);
}
.motto {
  position: relative;
  font-size: 7cqmin;
  text-shadow: 0.7cqmin 0.7cqmin 0 #000;
}
.confetti {
  position: absolute;
  top: -4%;
  width: 1.8cqmin;
  height: 3.4cqmin;
  background: var(--yellow);
  animation: rain 2.2s linear infinite both;
}
.confetti:nth-of-type(3n) {
  background: var(--green);
}
.confetti:nth-of-type(3n + 1) {
  background: #fff;
}
.flash {
  position: absolute;
  inset: 0;
  z-index: 250;
  pointer-events: none;
  background: #fff;
  animation: flash 0.45s ease-out both;
}
@keyframes wobble {
  20% {
    rotate: -16deg;
  }
  40% {
    rotate: 14deg;
  }
  60% {
    rotate: -8deg;
  }
  80% {
    rotate: 0deg;
  }
}
@keyframes twinkle {
  0%,
  100% {
    opacity: 0;
    scale: 0.4;
  }
  50% {
    opacity: 1;
    scale: 1.4;
  }
}
@keyframes turn {
  to {
    rotate: 360deg;
  }
}
@container (orientation: landscape) {
  .story {
    max-width: 28ch;
    min-height: 0;
  }
  .crowd .word {
    max-width: 32ch;
  }
  .pile {
    width: min(92cqw, 90cqh);
    height: 62cqh;
  }
}
@keyframes float {
  to {
    translate: 0 -108cqh;
    rotate: 30deg;
  }
}
@keyframes drop {
  from {
    translate: 0 -70cqh;
  }
}
@keyframes rain {
  to {
    translate: 0 112cqh;
    rotate: 540deg;
  }
}
@keyframes flash {
  from {
    opacity: 0.9;
  }
  to {
    opacity: 0;
  }
}
</style>
