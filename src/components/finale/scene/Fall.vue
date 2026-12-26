<script setup lang="ts">
/**
 * La chute : Merdant seul dans le noir, l'écran qui renvoie un reflet, l'erreur
 * de sauvegarde, puis l'appel au joueur en très grand.
 */
const SECONDS = { line1: 3, line2: 2.4, line3: 2.8 }

const { t } = useI18n()
const { score, replay, burst, shake, finish, at, speak } = useAnomalyScene()
const key = (k: string) => t(`components.finale.Cinematic.fall.${k}`)

const line = ref<'' | keyof typeof SECONDS>('')
const doc = ref(false)
const glass = ref(false)
const error = ref(false)
const words = ref(0)
const done = ref(false)

function say(which: keyof typeof SECONDS) {
  line.value = which
  speak(key(which), SECONDS[which], 46)
}
/** Un mot de l'appel : grosse caisse, et un accord entier sur le dernier. */
function slam(n: number) {
  words.value = n
  score.kick(1)
  score.snare(0.3)
  shake()
  if (n < 3)
    return
  score.boom()
  burst()
  for (const m of [38, 45, 50, 54, 57, 62]) {
    score.tone(m, 5, { vol: 0.09, cutoff: 2000, wet: 0.9 })
    score.tone(m + 0.12, 5, { vol: 0.06, cutoff: 2000, wet: 0.9 })
  }
  score.chant(62, 2.4, 0.13, 'hey')
}

onMounted(() => {
  const CUES: Array<[number, () => void]> = [
    [
      2.2,
      () => (doc.value = true),
    ],
    [
      3.6,
      () => say('line1'),
    ],
    [
      8.4,
      () => say('line2'),
    ],
    [
      12,
      () => say('line3'),
    ],
    // Silence complet.
    [
      17,
      () => {
        line.value = ''
        doc.value = false
        glass.value = true
      },
    ],
    [
      19.6,
      () => {
        error.value = true
        score.tone(64, 0.18, { type: 'square', vol: 0.13 })
        score.tone(57, 0.36, { type: 'square', vol: 0.13 }, 0.2)
      },
    ],
    [
      23,
      () => {
        error.value = false
        glass.value = false
      },
    ],
    [
      24.2,
      () => slam(1),
    ],
    [
      24.8,
      () => slam(2),
    ],
    [
      25.4,
      () => slam(3),
    ],
    [
      29.5,
      () => (done.value = true),
    ],
  ]
  CUES.forEach(([seconds, fn]) => at(seconds / 0.625, fn))
})
</script>

<template>
  <div class="anomaly-scene fall">
    <i class="glass" :class="{ on: glass }" aria-hidden="true" />
    <div class="doc" :class="{ on: doc, look: !!line }">
      <CharacterImage id="prof-merdant" :alt="t('components.finale.Cinematic.whoMerdant')" />
    </div>
    <p v-if="line" class="line">
      <AnomalySpoken :key="line" :text="key(line)" :seconds="SECONDS[line]" />
    </p>
    <p v-if="error" class="error" role="status">
      <span class="i-carbon-warning-alt" aria-hidden="true" />
      {{ key('error') }}
    </p>
    <h2 v-if="words" class="you">
      <span class="anomaly-slam">{{ key('a') }}</span>
      <span v-if="words > 1" class="anomaly-slam">{{ key('de') }}</span>
      <span v-if="words > 2" class="play anomaly-slam">{{ key('play') }}</span>
    </h2>
    <button v-if="done" type="button" class="anomaly-cta end anomaly-pop" @click="finish">
      {{ replay ? t('components.finale.Cinematic.quit') : t('components.finale.Cinematic.end') }}
    </button>
  </div>
</template>

<style scoped>
.fall {
  background: #040406;
}
/* Le reflet de la vitre : on se voit presque dedans. */
.glass {
  position: absolute;
  inset: -20%;
  background: linear-gradient(115deg, transparent 36%, #ffffff14 46%, #ffffff08 55%, transparent 64%);
  opacity: 0;
  transition: opacity 2s;
}
.glass.on {
  opacity: 1;
}
.doc {
  position: absolute;
  bottom: 6cqh;
  left: 4cqw;
  width: 26cqmin;
  height: 34cqmin;
  opacity: 0;
  transition:
    opacity 1.2s,
    transform 1.2s;
  filter: brightness(0.8);
}
.doc.on {
  opacity: 1;
}
.doc.look {
  transform: rotate(-10deg) translateY(-1cqmin);
}
.line {
  max-width: 24ch;
  font-size: clamp(22px, 6cqmin, 46px);
  font-weight: 600;
  line-height: 1.35;
  text-wrap: balance;
}
.error {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 18px;
  border: 2px solid #666;
  border-radius: 8px;
  color: #cfcfd6;
  font-family: var(--vhs);
  font-size: max(22px, 5cqmin);
}
.you {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-family: var(--poster);
  font-weight: 400;
  font-size: min(23cqw, 15cqh);
  line-height: 1.02;
}
.play {
  font-size: 1.22em;
  color: var(--violet);
}
.end {
  position: absolute;
  bottom: calc(5cqh + env(safe-area-inset-bottom));
}
</style>
