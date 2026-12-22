<script setup lang="ts">
import { followers, headliners } from '~/data/anomalyFascists'
import { formatExact } from '~/utils/formatCompact'

/**
 * Arrivée des fascistes : l'alerte, les têtes d'affiche une par une en plein
 * écran, puis tous les autres qui parlent en même temps, et le panier où ils
 * finissent tous.
 */
const ALERT_BEATS = 5
const TURN_BEATS = 4.25
const FASCISTS = 4_812_906
const everyone = [
  ...headliners,
  ...followers,
]
/** Bulles affichées en même temps : au-delà, on ne lit plus rien. */
const MAX_BUBBLES = 6

const { t, locale } = useI18n()
const { score, landscape, reduced, burst, shake, impact, next, at, ramp, babble, tick } = useAnomalyScene()

const step = ref<'alert' | 'solo' | 'crowd' | 'basket'>('alert')
const turn = ref(0)
const speaker = computed(() => headliners[turn.value])
const count = ref(1)
const talking = ref('')
const refused = ref(false)
const bubbles = ref<Array<{ id: string, name: string, x: number, y: number }>>([])
const quote = (id: string) => t(`components.anomaly.Reveal.fascists.quotes.${id}`)

/** Sirène à deux tons. */
function siren(beats: number) {
  for (let i = 0; i < beats; i++) {
    score.tone(i % 2
      ? 69
      : 76, 0.6, {
      type: 'square',
      vol: 0.09,
      cutoff: 1500,
      wet: 0.4,
    }, i * 0.625)
  }
}

onMounted(() => {
  impact()
  burst('#e1122f')
  siren(ALERT_BEATS)
  tick(t('components.anomaly.Reveal.fascists.arrival'), 38)
  at(1, shake)
  at(2, () => burst('#e1122f'))
  at(ALERT_BEATS, () => {
    step.value = 'solo'
    score.music(16, 3, 1)
    ramp(headliners.length * TURN_BEATS + 14, (p) => {
      count.value = Math.max(1, Math.round(FASCISTS * p ** 2.5))
    })
  })
  headliners.forEach((fascist, i) => at(ALERT_BEATS + i * TURN_BEATS, () => {
    turn.value = i
    burst(i % 2
      ? '#e1122f'
      : '#b83dff')
    shake()
    score.kick(0.9)
    score.boom()
    babble(quote(fascist.id), 2.6, fascist.pitch + 10)
  }))

  // Puis tout le monde parle en même temps, de plus en plus vite.
  const crowd = ALERT_BEATS + headliners.length * TURN_BEATS
  at(crowd, () => {
    step.value = 'crowd'
    burst()
    impact()
  })
  let beat = crowd + 1
  followers.forEach((fascist, i) => {
    at(beat, () => {
      talking.value = fascist.id
      // Une position par rang : deux bulles voisines dans le temps ne se couvrent pas.
      bubbles.value = [
        ...bubbles.value,
        {
          id: fascist.id,
          name: fascist.name,
          x: (i % 2) * 48 + (i * 7) % 5,
          y: 10 + (i * 31) % 66,
        },
      ].slice(-MAX_BUBBLES)
      score.tone(fascist.pitch + 12, 0.1, { type: 'square', vol: 0.11 })
      score.tone(fascist.pitch + 19, 0.12, { type: 'square', vol: 0.09 }, 0.07)
      score.kick(0.3)
    })
    beat += Math.max(0.6, 1.7 - i * 0.09)
  })
  at(beat - 2, () => score.riser(3))

  at(beat + 1, () => {
    step.value = 'basket'
    bubbles.value = []
    talking.value = ''
    score.cut()
    impact()
    burst('#ffd23f')
    tick(t('components.anomaly.Reveal.fascists.basket'), 45)
    // Ils tombent dedans un par un.
    everyone.forEach((_, i) => {
      score.kick(0.3, 0.3 + i * 0.07)
      score.tone(70 - i, 0.12, { type: 'triangle', vol: 0.12, to: 40 - i / 2 }, 0.3 + i * 0.07)
    })
  })
  at(beat + 6.5, () => {
    refused.value = true
    score.snare(0.3)
    score.kick(0.6)
    score.tone(38, 0.5, { type: 'square', vol: 0.12, to: 30 })
  })
  at(beat + 10.5, next)
})
</script>

<template>
  <div class="anomaly-scene fascists" :class="[`is-${step}`, { tall: !landscape }]">
    <template v-if="step === 'alert'">
      <i class="hazard top" aria-hidden="true" />
      <p class="anomaly-kicker siren">
        {{ t('components.anomaly.Reveal.fascists.alert') }}
      </p>
      <h2 class="anomaly-heavy arrival">
        <AnomalyWords :text="t('components.anomaly.Reveal.fascists.arrival')" />
      </h2>
      <i class="hazard bottom" aria-hidden="true" />
    </template>

    <p v-if="step === 'solo' || step === 'crowd'" class="anomaly-heavy total">
      {{ t('components.anomaly.Reveal.fascists.count', { n: formatExact(count, locale) }) }}
    </p>

    <div v-if="step === 'solo'" :key="turn" class="solo" :class="turn % 2 ? 'right' : 'left'">
      <i class="slab" aria-hidden="true" />
      <div class="portrait">
        <CharacterImage :id="speaker.id" :alt="speaker.name" />
      </div>
      <div class="speech">
        <h3 class="anomaly-heavy">
          {{ speaker.name }}
        </h3>
        <p aria-live="polite">
          <AnomalyWords :text="quote(speaker.id)" />
        </p>
      </div>
    </div>

    <template v-if="step === 'crowd'">
      <div class="faces" aria-hidden="true">
        <div v-for="(f, i) in everyone" :key="f.id" class="face" :class="{ talking: talking === f.id }" :style="{ animationDelay: `${i * 0.03}s` }">
          <CharacterImage :id="f.id" alt="" :icon="f.icon" />
        </div>
      </div>
      <div v-for="b in bubbles" :key="b.id" class="bubble anomaly-pop" :style="{ left: `${b.x}%`, top: `${b.y}%` }">
        <b>{{ b.name }}</b>{{ quote(b.id) }}
      </div>
    </template>

    <template v-if="step === 'basket'">
      <p class="anomaly-heavy verdict">
        <AnomalyWords :text="t('components.anomaly.Reveal.fascists.basket')" />
      </p>
      <div class="bin" :class="{ refused }" aria-hidden="true">
        <div
          v-for="(f, i) in everyone"
          :key="f.id"
          class="face"
          :style="{
            '--x': `${(i * 37) % 78 + 3}%`,
            '--y': `${Math.floor(i / 7) * 7 + (i % 3) * 2}cqmin`,
            '--r': `${(i * 67) % 90 - 45}deg`,
            'animationDelay': reduced ? '0s' : `${i * 0.07}s`,
          }"
        >
          <CharacterImage :id="f.id" alt="" :icon="f.icon" />
        </div>
        <i class="wicker" />
      </div>
      <p class="anomaly-say no" :class="{ on: refused }">
        {{ t('components.anomaly.Reveal.fascists.refused') }}
      </p>
    </template>

    <div v-if="step === 'solo' || step === 'crowd'" class="chyron" aria-hidden="true">
      <b>{{ t('components.anomaly.Reveal.fascists.live') }}</b>
      <p><span>{{ t('components.anomaly.Reveal.fascists.ticker') }}</span></p>
    </div>
  </div>
</template>

<style scoped>
.fascists.is-alert {
  background: var(--red);
  animation: alarm 0.625s steps(2) infinite;
}
.hazard {
  position: absolute;
  left: 0;
  right: 0;
  height: 12cqh;
  background: repeating-linear-gradient(-55deg, #000 0 5cqmin, var(--yellow) 5cqmin 10cqmin);
  background-size: 200% 100%;
  animation: hazard 1.4s linear infinite;
}
.hazard.top {
  top: 0;
}
.hazard.bottom {
  bottom: 0;
  animation-direction: reverse;
}
.siren {
  padding: 1cqmin 3cqmin;
  background: #000;
  font-size: max(18px, 5cqmin);
}
.arrival {
  font-size: min(15cqw, 24cqh);
  color: #fff;
  text-shadow: 1.2cqmin 1.2cqmin 0 #000;
}
.total {
  position: absolute;
  top: max(3cqmin, env(safe-area-inset-top));
  z-index: 20;
  padding: 0.6cqmin 2.4cqmin;
  background: #000;
  color: var(--yellow);
  font-size: max(20px, 5.5cqmin);
  font-variant-numeric: tabular-nums;
}
.solo {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #1b0508;
}
.solo.right {
  background: #150520;
}
.slab {
  position: absolute;
  inset: -20cqh -20cqw;
  background: repeating-linear-gradient(-62deg, var(--red) 0 9cqmin, #c10c26 9cqmin 18cqmin);
  clip-path: polygon(0 0, 58% 0, 40% 100%, 0 100%);
  animation: slab 0.3s cubic-bezier(0.2, 0.9, 0.3, 1) both;
}
.right .slab {
  background: repeating-linear-gradient(62deg, var(--violet) 0 9cqmin, #9422d8 9cqmin 18cqmin);
  clip-path: polygon(42% 0, 100% 0, 100% 100%, 60% 100%);
  --from: 60cqw;
}
.portrait {
  position: absolute;
  bottom: 7cqh;
  left: 3cqw;
  width: 44cqw;
  height: 78cqh;
  --from: -60cqw;
  filter: drop-shadow(1.6cqmin 1.6cqmin 0 #000);
  animation: slide 0.38s cubic-bezier(0.2, 1.3, 0.4, 1) both;
}
.right .portrait {
  left: auto;
  right: 3cqw;
  --from: 60cqw;
}
.speech {
  position: absolute;
  top: 50%;
  left: 47cqw;
  right: 4cqw;
  translate: 0 -50%;
  text-align: left;
}
.right .speech {
  left: 4cqw;
  right: 47cqw;
}
.speech h3 {
  font-size: 12cqmin;
  color: #fff;
  text-shadow: 0.9cqmin 0.9cqmin 0 #000;
  animation: anomaly-slam 0.3s 0.1s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}
.speech p {
  margin-top: 2.5cqmin;
  padding: 2.6cqmin 3.2cqmin;
  border: 0.6cqmin solid #000;
  background: #fff;
  color: #141218;
  font-weight: 800;
  font-size: max(19px, 5cqmin);
  line-height: 1.22;
  box-shadow: 1.4cqmin 1.4cqmin 0 #000;
  rotate: -1.5deg;
}
.right .speech p {
  rotate: 1.5deg;
}
.tall .slab,
.tall .right .slab {
  clip-path: polygon(0 0, 100% 0, 100% 50%, 0 66%);
}
.tall .portrait,
.tall .right .portrait {
  top: 10cqh;
  bottom: auto;
  left: 4cqw;
  right: 4cqw;
  width: auto;
  height: 46cqh;
}
.tall .speech,
.tall .right .speech {
  top: 54cqh;
  left: 5cqw;
  right: 5cqw;
  translate: none;
}
.tall .speech h3 {
  font-size: 12cqmin;
}
.tall .speech p {
  font-size: max(19px, 6cqmin);
}
.faces {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  gap: 1cqmin;
  width: min(96cqw, 200cqh);
}
.tall .faces {
  grid-template-columns: repeat(5, 1fr);
  width: min(94cqw, 62cqh);
}
.face {
  aspect-ratio: 1;
  min-width: 0;
  overflow: hidden;
  border: 0.5cqmin solid #000;
  border-radius: 50%;
  background: var(--red);
}
.face:nth-child(even) {
  background: var(--violet);
}
.faces .face {
  animation: anomaly-pop 0.3s cubic-bezier(0.2, 1.5, 0.4, 1) both;
  transition: scale 0.15s;
}
.faces .talking {
  scale: 1.35;
  z-index: 2;
  border-color: var(--yellow);
}
.bubble {
  position: absolute;
  z-index: 10;
  width: 48%;
  padding: 1.4cqmin 2cqmin;
  border: 0.5cqmin solid #000;
  background: #fff;
  color: #141218;
  font-weight: 800;
  font-size: max(14px, 3.5cqmin);
  line-height: 1.2;
  text-align: left;
  box-shadow: 1cqmin 1cqmin 0 #000;
}
.bubble b {
  display: block;
  color: #c0105a;
  font-size: 0.8em;
}
.chyron {
  position: absolute;
  inset: auto 0 0;
  z-index: 30;
  display: flex;
  background: #fff;
  color: #111;
  font-weight: 800;
  font-size: max(13px, 3cqmin);
}
.chyron b {
  padding: 1.6cqmin 2.5cqmin;
  background: var(--red);
  color: #fff;
  white-space: nowrap;
}
.chyron p {
  flex: 1;
  overflow: hidden;
  padding: 1.6cqmin 0;
  white-space: nowrap;
  text-align: left;
}
.chyron span {
  display: inline-block;
  padding-left: 40%;
  animation: tick 34s linear infinite;
}
.fascists.is-basket {
  background: var(--night);
}
.verdict {
  font-size: 10cqmin;
  color: var(--yellow);
}
.bin {
  position: relative;
  width: min(92cqw, 100cqmin);
  height: 56cqmin;
}
.bin .face {
  position: absolute;
  left: var(--x);
  bottom: calc(12cqmin + var(--y));
  width: 17cqmin;
  rotate: var(--r);
  animation: drop 0.55s cubic-bezier(0.4, 0, 0.9, 0.6) both;
}
.wicker {
  position: absolute;
  left: -2%;
  right: -2%;
  bottom: 0;
  height: 26cqmin;
  border: 1cqmin solid #000;
  border-top: 3.4cqmin solid #6d4416;
  border-radius: 0 0 9cqmin 9cqmin;
  background:
    repeating-linear-gradient(90deg, #0000 0 3cqmin, #00000038 3cqmin 3.6cqmin),
    repeating-linear-gradient(0deg, #b97a30 0 2.4cqmin, #a06524 2.4cqmin 4.8cqmin);
}
.bin.refused {
  animation: kicked 2.2s 0.4s cubic-bezier(0.5, -0.4, 0.8, 0.5) forwards;
}
.no {
  opacity: 0;
  font-weight: 700;
}
.no.on {
  opacity: 1;
  animation: anomaly-slam 0.32s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}
@keyframes alarm {
  50% {
    background: #7d0a1a;
  }
}
@keyframes hazard {
  to {
    background-position: 24.4cqmin 0;
  }
}
@keyframes slab {
  from {
    transform: translateX(var(--from, -60cqw));
  }
}
@keyframes slide {
  from {
    transform: translateX(var(--from));
  }
}
@keyframes tick {
  to {
    transform: translateX(-100%);
  }
}
@keyframes drop {
  from {
    transform: translateY(-110cqh);
  }
}
@keyframes kicked {
  to {
    transform: translate(110cqw, -30cqh) rotate(80deg);
  }
}
</style>
