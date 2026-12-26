<script setup lang="ts">
import FinaleFrame from '../Frame.vue'

/** Plus de public : la région se recolore, chaque foyer se retrouve seul. */
const LOSERS = [
  { id: 'marine-lahaine', name: 'Marine Lahaine', pitch: 55 },
  { id: 'eric-zemmerde', name: 'Éric Zemmerde', pitch: 43 },
  { id: 'jordan-bavardella', name: 'Jordan Bavardella', pitch: 53 },
  { id: 'donald-trompe', name: 'Donald Trompe', pitch: 38 },
  { id: 'vladimir-putain', name: 'Vladimir Putain', pitch: 33 },
] as const
const TALK_SECONDS = 3
const TURN_SECONDS = 4.6
const SKIES = [
  '#2b1240',
  '#10304a',
  '#0f4a42',
  '#54480f',
  '#5c2410',
]

const { t } = useI18n()
const { score, burst, shake, next, at, every, speak } = useAnomalyScene()
const key = (k: string) => t(`components.finale.Cinematic.nobody.${k}`)
const { circus } = useFinaleMusic(score, every)

const index = ref(0)
const loser = computed(() => LOSERS[index.value])

/** Fanfare de cirque, avec une fausse note différente pour chacun. */
function fanfare(i: number) {
  ;[60, 64, 67].forEach((m, n) => score.tone(m + i * 2, 0.18, { type: 'square', vol: 0.11, cutoff: 3000 }, n * 0.14))
  score.tone(72 + i * 2 - 1, 0.7, {
    type: 'sawtooth',
    vol: 0.13,
    to: 58 + i * 2,
    wet: 0.5,
  }, 0.44)
  score.kick(0.8)
  score.snare(0.3, 0.44)
}

function show(i: number) {
  index.value = i
  fanfare(i)
  burst(SKIES[i])
  shake()
  at(0.8, () => speak(t(`components.finale.Cinematic.nobody.quotes.${LOSERS[i].id}`), TALK_SECONDS, LOSERS[i].pitch))
}

onMounted(() => {
  circus()
  LOSERS.forEach((_, i) => at(i * TURN_SECONDS / 0.625 + 0.5, () => show(i)))
  at(LOSERS.length * TURN_SECONDS / 0.625 + 2, next)
})
</script>

<template>
  <FinaleFrame :speaker="loser.name" class="nobody" :style="{ background: SKIES[index] }">
    <template #top>
      <p class="anomaly-kicker">
        {{ key('title') }}
      </p>
      <p class="zones anomaly-heavy">
        {{ t('components.finale.Cinematic.nobody.zone', { n: index + 1, total: LOSERS.length }) }}
      </p>
    </template>
    <div :key="loser.id" class="stage" :class="loser.id">
      <i class="prop" aria-hidden="true" />
      <div class="face anomaly-pop">
        <CharacterImage :id="loser.id" :alt="loser.name" />
      </div>
      <p class="sign anomaly-heavy anomaly-slam">
        {{ t(`components.finale.Cinematic.nobody.props.${loser.id}`) }}
      </p>
    </div>
    <template #caption>
      <AnomalyWords :key="loser.id" :text="t(`components.finale.Cinematic.nobody.quotes.${loser.id}`)" :gap="0.16" />
    </template>
  </FinaleFrame>
</template>

<style scoped>
.nobody {
  transition: background 0.6s;
}
.zones {
  font-size: max(18px, 4.6cqmin);
  color: var(--yellow);
}
.stage {
  position: absolute;
  inset: 0;
}
.face {
  position: absolute;
  inset: 4% 16% 14%;
  filter: drop-shadow(1.4cqmin 1.4cqmin 0 #000);
  animation:
    anomaly-pop 0.3s both,
    shrink 4s 1.5s ease-in forwards;
  transform-origin: bottom;
}
.sign {
  position: absolute;
  left: 50%;
  bottom: 0;
  width: max-content;
  max-width: 100%;
  translate: -50% 0;
  padding: 0.5em 0.8em;
  background: #000;
  font-size: max(17px, 4.6cqmin);
  rotate: -3deg;
}
.prop {
  position: absolute;
  inset: auto 0 12% 0;
  height: 22%;
}
/* Chaises vides. */
.marine-lahaine .prop {
  background: repeating-linear-gradient(to right, transparent 0 4%, #ffffff33 4% 11%, transparent 11% 14%);
  clip-path: polygon(0 40%, 100% 40%, 100% 100%, 0 100%);
}
/* Une pile de livres invendus. */
.eric-zemmerde .prop {
  inset: auto 2% 12% auto;
  width: 20%;
  height: 60%;
  background: repeating-linear-gradient(to bottom, #e8e0c8 0 8px, #7a1220 8px 16px);
}
.jordan-bavardella .prop {
  inset: 2% 6% 16%;
  height: auto;
  border: 4px solid #ff3d3d;
  border-radius: 24px;
}
/* Le mur. */
.donald-trompe .prop {
  inset: auto 0 12% 0;
  z-index: 1;
  height: 34%;
  background:
    repeating-linear-gradient(to bottom, transparent 0 22px, #5a2510 22px 26px),
    repeating-linear-gradient(to right, #a8492a 0 44px, #5a2510 44px 48px);
}
/* La fenêtre, ouverte sur la nuit. */
.vladimir-putain .prop {
  inset: 0 4% auto auto;
  width: 34%;
  height: 56%;
  border: 6px solid #f4f1ea;
  background: #050a1a;
  box-shadow: inset 0 0 0 2px #f4f1ea;
}
@keyframes shrink {
  to {
    transform: scale(0.74);
  }
}
</style>
