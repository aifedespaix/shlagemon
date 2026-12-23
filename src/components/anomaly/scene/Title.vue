<script setup lang="ts">
/**
 * Le nom claque lettre par lettre : LE FASCISME. Ceux qui le portent en
 * prennent pour leur grade. Et un seul but, montré en deux barres : devenir
 * plus fort que lui.
 */
/** Niveau affiché des fascistes, et plafond visé par le joueur. */
const PEAK = 200
const DUEL = 13

const { t } = useI18n()
const { score, averageLevel, burst, shake, impact, next, at, ramp, tick } = useAnomalyScene()

const step = ref<'name' | 'fight' | 'duel' | 'win'>('name')
const letters = ref(0)
const striped = ref(false)
const line = ref<'talk' | 'stronger'>('talk')
const mine = ref(Math.min(averageLevel.value, 190))
const goal = ref(false)

const words = computed(() => {
  let index = 0
  return t('components.anomaly.Reveal.title.name').split(' ').map(word => [...word].map(char => ({ char, index: index++ })))
})

onMounted(() => {
  const length = words.value.flat().length
  for (let i = 0; i < length; i++) {
    at(1 + i * 0.25, () => {
      letters.value = i + 1
      score.kick(0.6)
      shake()
    })
  }
  at(4.5, () => {
    striped.value = true
    burst()
    impact()
    score.music(2, 4)
  })
  at(7.5, () => {
    step.value = 'fight'
    burst('#2fd597')
    impact()
    score.clap(0.4)
    tick(t('components.anomaly.Reveal.title.fight'), 50)
    score.chant(50, 1.4, 0.1)
    score.chant(57, 1.4, 0.1)
  })
  at(DUEL, () => {
    step.value = 'duel'
    score.cut()
    score.boom()
    score.tone(26, 5, { vol: 0.08, attack: 2, cutoff: 320 })
    tick(t('components.anomaly.Reveal.title.talk'), 52)
  })
  at(DUEL + 3, () => {
    line.value = 'stronger'
    burst('#2fd597')
    score.kick(0.8)
    tick(t('components.anomaly.Reveal.title.stronger'), 62)
  })
  at(DUEL + 5.5, () => {
    goal.value = true
    score.music(2, 3)
    score.riser(4)
    const from = mine.value
    ramp(3.5, p => (mine.value = Math.round(from + (PEAK - from) * p ** 1.4)))
    for (let n = 0; n < 14; n++)
      at(n * 0.25, () => score.tone(60 + n, 0.1, { type: 'square', vol: 0.08 }))
  })
  at(DUEL + 9.5, () => {
    step.value = 'win'
    burst('#2fd597')
    impact()
    score.clap(0.4)
  })
  at(DUEL + 12.5, next)
})
</script>

<template>
  <div class="anomaly-scene title" :class="[`is-${step}`, { striped: striped && step === 'name' }]">
    <template v-if="step === 'name' || step === 'fight'">
      <p class="anomaly-kicker">
        {{ t('components.anomaly.Reveal.title.kicker') }}
      </p>
      <h2 class="anomaly-heavy name" :aria-label="t('components.anomaly.Reveal.title.name')">
        <span v-for="(word, w) in words" :key="w" aria-hidden="true">
          <span v-for="l in word" :key="l.index" class="letter" :class="{ 'anomaly-slam in': letters > l.index }">{{ l.char }}</span>
        </span>
        <i v-if="step === 'fight'" class="strike" aria-hidden="true" />
      </h2>
      <p class="anomaly-heavy fight" aria-live="polite">
        <AnomalyWords v-if="step === 'fight'" :text="t('components.anomaly.Reveal.title.fight')" />
      </p>
    </template>

    <template v-else>
      <p class="anomaly-heavy talk" :class="line" aria-live="polite">
        <AnomalyWords :text="t(`components.anomaly.Reveal.title.${line}`)" />
      </p>
      <div class="versus" :style="{ '--mine': mine / PEAK }">
        <div class="side them">
          <b class="anomaly-heavy">{{ step === 'win' ? t('components.anomaly.Reveal.title.boom') : t('components.anomaly.Reveal.title.level', { n: PEAK }) }}</b>
          <i />
          <span class="anomaly-heavy">{{ t('components.anomaly.Reveal.title.them') }}</span>
        </div>
        <div class="side you">
          <b class="anomaly-heavy">{{ t('components.anomaly.Reveal.title.level', { n: mine }) }}</b>
          <i />
          <span class="anomaly-heavy">{{ t('components.anomaly.Reveal.title.you') }}</span>
        </div>
      </div>
      <p class="anomaly-say goal">
        <AnomalyWords v-if="goal" :text="t('components.anomaly.Reveal.title.goal')" />
      </p>
    </template>
  </div>
</template>

<style scoped>
.title {
  background: #000;
  padding-bottom: calc(9cqmin + 60px);
}
.title.striped {
  background: repeating-linear-gradient(-55deg, var(--red) 0 6cqmin, #b50d25 6cqmin 12cqmin);
  background-size: 200% 200%;
  animation: stripes 1.2s linear infinite;
}
.title.is-fight {
  background: #06281c;
}
.name {
  position: relative;
  font-size: min(16.5cqw, 34cqh);
  text-shadow: 1cqmin 1cqmin 0 #000;
}
.name > span {
  display: block;
  white-space: nowrap;
}
.name > span:first-child {
  font-size: 0.55em;
}
.letter {
  display: inline-block;
  visibility: hidden;
}
.letter.in {
  visibility: visible;
}
.is-fight .name {
  color: #7f8b86;
}
/* Coup de bombe verte en travers du mot. */
.strike {
  position: absolute;
  left: -6%;
  right: -6%;
  top: 66%;
  height: 0.16em;
  border-radius: 99px;
  background: var(--green);
  rotate: -6deg;
  transform-origin: left;
  animation: strike 0.3s cubic-bezier(0.7, 0, 0.2, 1) both;
}
.fight.anomaly-heavy {
  max-width: 18ch;
  min-height: 2.9em;
  font-size: max(26px, 7.6cqmin);
  text-wrap: balance;
  color: var(--green);
}
.talk {
  min-height: 2em;
  display: grid;
  place-items: center;
  font-size: 8cqmin;
}
.talk.stronger {
  color: var(--green);
}
.versus {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 14cqmin;
  height: 46cqmin;
}
.side {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 1cqmin;
  width: 30cqmin;
  height: 100%;
  font-size: max(20px, 5.5cqmin);
}
.side i {
  width: 18cqmin;
  height: 30cqmin;
  border: 0.6cqmin solid #000;
  transform-origin: bottom;
  background: var(--red);
  transition: transform 0.35s cubic-bezier(0.7, -0.4, 0.8, 1);
}
.side b {
  font-variant-numeric: tabular-nums;
}
.you i {
  background: var(--green);
  transform: scaleY(var(--mine));
  transition: none;
}
.is-win .them i {
  transform: scaleY(0.05);
}
.is-win .them b {
  color: var(--yellow);
  animation: anomaly-slam 0.32s both;
}
.is-win .you {
  animation: jump 0.3125s ease-out infinite alternate;
}
.goal {
  min-height: 2.8em;
  max-width: 40ch;
  font-weight: 700;
}
@keyframes stripes {
  to {
    background-position: 27.8cqmin 19.5cqmin;
  }
}
@keyframes strike {
  from {
    transform: scaleX(0);
  }
}
@keyframes jump {
  to {
    translate: 0 -2cqmin;
  }
}
</style>
