<script setup lang="ts">
/**
 * Le noir, un dernier confetti, puis Merdant qui brille un peu trop et part se
 * reposer. Ce qu'il murmure en dormant annonce ce qu'il deviendra.
 */
const { t } = useI18n()
const { score, replay, canFight, burst, impact, finish, reduced, at, ramp, babble } = useAnomalyScene()

const step = ref<'dark' | 'talk' | 'sleep' | 'before' | 'strangers' | 'rest' | 'end'>('dark')
const typed = ref('')
const awake = computed(() => step.value === 'talk')

function type(text: string, beats: number, pitch: number) {
  babble(text, beats, pitch)
  if (reduced.value) {
    typed.value = text
    return
  }
  ramp(beats, p => (typed.value = text.slice(0, Math.ceil(text.length * p))))
}

onMounted(() => {
  // La pause : rien, le temps de reprendre son souffle.
  at(5, () => {
    step.value = 'talk'
    burst('#b83dff')
    score.music(3, 1)
    type(t('components.anomaly.Reveal.merdant.line'), 9, 50)
  })
  at(16.5, () => {
    step.value = 'sleep'
    score.tone(38, 2, { type: 'sine', vol: 0.2, to: 26 })
    score.kick(0.5)
  })
  at(18, () => {
    score.noise(0.8, 0.12, 500, 'bandpass')
    score.tone(33, 0.9, {
      type: 'sawtooth',
      vol: 0.06,
      cutoff: 300,
      to: 38,
    })
  })
  at(20.5, () => {
    step.value = 'before'
    score.cut()
    score.tone(20, 4, { vol: 0.16, attack: 1.5, cutoff: 260 })
    score.tone(26.5, 4, { vol: 0.1, attack: 2, cutoff: 500 })
    babble(t('components.anomaly.Reveal.merdant.before'), 2, 38)
  })
  at(24, () => {
    step.value = 'strangers'
    burst('#ff3d7f')
    impact()
    babble(t('components.anomaly.Reveal.merdant.strangers'), 1.5, 31)
  })
  at(27, () => {
    step.value = 'rest'
    score.cut()
    score.kick(0.6)
  })
  at(30, () => (step.value = 'end'))
})
</script>

<template>
  <div class="anomaly-scene merdant" :class="`is-${step}`">
    <i v-if="step === 'dark'" class="leftover" aria-hidden="true" />
    <template v-else-if="step === 'rest' || step === 'end'">
      <p class="anomaly-heavy bye">
        <AnomalyWords :text="t('components.anomaly.Reveal.merdant.rest')" />
      </p>
      <p class="badge">
        {{ t('components.anomaly.Reveal.merdant.badge') }}
      </p>
      <button type="button" class="anomaly-cta anomaly-pop" :class="{ invisible: step !== 'end' }" @click="finish">
        {{ canFight ? t('components.anomaly.Reveal.firstFight') : replay ? t('components.anomaly.Reveal.quit') : t('components.anomaly.Reveal.go') }}
      </button>
    </template>
    <template v-else>
      <div class="portrait anomaly-pop">
        <CharacterImage id="prof-merdant" :alt="t('components.anomaly.Reveal.whoMerdant')" />
      </div>
      <p class="anomaly-kicker">
        {{ t('components.anomaly.Reveal.whoMerdant') }}
      </p>
      <p class="anomaly-say words" aria-live="polite">
        {{ awake ? typed : t(`components.anomaly.Reveal.merdant.${step}`) }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.merdant {
  background: #000;
}
.is-talk {
  background: var(--night);
}
.leftover {
  position: absolute;
  top: 0;
  left: 50%;
  width: 2cqmin;
  height: 3.4cqmin;
  background: var(--yellow);
  animation: leaf 3.1s ease-in-out both;
}
.portrait {
  width: 48cqmin;
  height: 48cqmin;
}
.portrait :deep(img) {
  filter: drop-shadow(0 0 2cqmin var(--violet));
  transition:
    transform 1.2s cubic-bezier(0.6, 0, 0.3, 1.2),
    filter 1.6s;
}
:is(.is-sleep, .is-before, .is-strangers) .portrait :deep(img) {
  transform: rotate(-90deg);
  filter: brightness(0.3);
}
.is-strangers .portrait :deep(img) {
  filter: sepia(1) hue-rotate(285deg) saturate(3) brightness(0.75) drop-shadow(0 0 5cqmin var(--pink));
  transition: none;
}
.words {
  min-height: 5.4em;
}
:is(.is-before, .is-strangers) .words {
  color: var(--pink);
  font-style: italic;
}
.bye {
  font-size: 9cqmin;
}
.badge {
  padding: 4px 14px;
  border: 2px solid var(--violet);
  border-radius: 99px;
  font: 700 max(12px, 2.4cqmin) var(--mono);
  color: var(--violet);
}
@keyframes leaf {
  0% {
    transform: translate(0, -6cqh);
  }
  25% {
    transform: translate(9cqmin, 26cqh) rotate(140deg);
  }
  50% {
    transform: translate(-7cqmin, 52cqh) rotate(-80deg);
  }
  75% {
    transform: translate(6cqmin, 78cqh) rotate(120deg);
  }
  100% {
    transform: translate(0, 105cqh) rotate(20deg);
  }
}
</style>
