<script setup lang="ts">
/**
 * Le noir, un dernier confetti, puis Merdant qui brille un peu trop et part se
 * reposer. Ce qu'il murmure en dormant annonce ce qu'il deviendra.
 */
/** Durée des phrases, en secondes : partagée par la voix et les lettres. */
const SECONDS = { line: 6.6, before: 2, strangers: 1.5 }
/** Secondes entre deux mots de l'adieu. */
const BYE_GAP = 0.32

const { t } = useI18n()
const { score, replay, canFight, burst, shake, impact, finish, at, speak } = useAnomalyScene()

type Step = 'dark' | 'talk' | 'sleep' | 'before' | 'strangers' | 'rest' | 'end'
const step = ref<Step>('dark')
const stamped = ref(false)
const text = (key: string) => t(`components.anomaly.Reveal.merdant.${key}`)

/** Un ronflement : on inspire en montant, on souffle en sifflant. */
function snore() {
  score.tone(29, 0.75, {
    vol: 0.13,
    attack: 0.25,
    cutoff: 420,
    to: 34,
  })
  score.noise(0.75, 0.12, 420, 'bandpass')
  score.tone(79, 0.8, {
    type: 'sine',
    vol: 0.05,
    attack: 0.1,
    wet: 0.5,
    to: 70,
  }, 0.85)
}

onMounted(() => {
  // La pause : rien, le temps de reprendre son souffle.
  at(5, () => {
    step.value = 'talk'
    burst('#b83dff')
    score.music(3, 1)
    speak(text('line'), SECONDS.line, 50)
  })
  at(16.5, () => {
    step.value = 'sleep'
    // Il bascule, et il tombe.
    score.tone(62, 0.7, { type: 'triangle', vol: 0.14, to: 38 })
    score.kick(0.8, 0.75)
    score.noise(0.2, 0.2, 500)
  })
  at(18, snore)
  at(20.6, snore)
  at(23, () => {
    step.value = 'before'
    score.cut()
    score.tone(20, 4, { vol: 0.16, attack: 1.5, cutoff: 260 })
    score.tone(26.5, 4, { vol: 0.1, attack: 2, cutoff: 500 })
    speak(text('before'), SECONDS.before, 48, 'murmur')
  })
  at(27.5, () => {
    step.value = 'strangers'
    burst('#ff3d7f')
    impact()
    speak(text('strangers'), SECONDS.strangers, 42, 'murmur')
  })
  at(31.5, () => {
    step.value = 'rest'
    score.cut()
    // Une note grave par mot, qui descend, comme on referme une porte.
    text('rest').split(' ').forEach((_, i) => {
      score.kick(0.6, i * BYE_GAP)
      score.tone(50 - [0, 2, 4, 5][i % 4], 1.4, { type: 'triangle', vol: 0.24, wet: 0.7 }, i * BYE_GAP)
      score.tone(74 - [0, 2, 4, 5][i % 4], 1, { type: 'sine', vol: 0.12, wet: 0.7 }, i * BYE_GAP)
    })
  })
  // Le tampon.
  at(34.5, () => {
    stamped.value = true
    shake()
    score.kick(0.9)
    score.snare(0.35)
    score.tone(45, 0.5, {
      type: 'square',
      vol: 0.12,
      cutoff: 900,
      to: 33,
    })
  })
  at(36.5, () => {
    step.value = 'end'
    ;[62, 69, 74].forEach((m, i) => score.tone(m, 0.5, {
      type: 'square',
      vol: 0.1,
      cutoff: 3000,
      wet: 0.4,
    }, i * 0.09))
  })
})
</script>

<template>
  <div class="anomaly-scene merdant" :class="`is-${step}`">
    <i v-if="step === 'dark'" class="leftover" aria-hidden="true" />
    <template v-else-if="step === 'rest' || step === 'end'">
      <p class="anomaly-heavy bye">
        <AnomalyWords :text="text('rest')" :gap="BYE_GAP" />
      </p>
      <p class="badge" :class="stamped ? 'anomaly-slam' : 'invisible'">
        {{ text('badge') }}
      </p>
      <button type="button" class="anomaly-cta" :class="step === 'end' ? 'anomaly-pop' : 'invisible'" @click="finish">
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
        <AnomalySpoken v-if="step === 'talk'" :text="text('line')" :seconds="SECONDS.line" />
        <span v-else-if="step === 'sleep'" class="snore">
          <span class="sr-only">{{ text('sleep') }}</span>
          <i v-for="n in 3" :key="n" aria-hidden="true" :style="{ animationDelay: `${0.95 + n * 0.28}s` }">Z</i>
        </span>
        <AnomalySpoken v-else-if="step === 'before' || step === 'strangers'" :key="step" :text="text(step)" :seconds="SECONDS[step]" mood="murmur" />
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
.snore {
  position: absolute;
  left: 50%;
  top: 34%;
  font-family: var(--poster);
  font-weight: 900;
}
/* Les Z montent en grossissant, au rythme du ronflement. */
.snore i {
  position: absolute;
  font-size: 7cqmin;
  color: #cdbcff;
  animation: snore 1.62s ease-out infinite both;
}
.snore i:nth-of-type(2) {
  left: 6cqmin;
  font-size: 10cqmin;
}
.snore i:nth-of-type(3) {
  left: 14cqmin;
  font-size: 14cqmin;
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
@keyframes snore {
  0% {
    opacity: 0;
    transform: translateY(6cqmin) scale(0.4) rotate(-14deg);
  }
  30% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(-20cqmin) scale(1.1) rotate(12deg);
  }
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
