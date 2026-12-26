<script setup lang="ts">
import FinaleFrame from '../Frame.vue'
import FinaleVirus from '../Virus.vue'

/**
 * La spore cherche un nouvel hôte : quatre tentatives, quatre rejets. On peut la
 * toucher pour la chasser, elle proteste et saute ailleurs.
 */
type Speaker = 'disease' | 'host'
interface Beat { host: string, key: string, by: Speaker, seconds: number }
const BEATS: Beat[] = [
  {
    host: 'ondejeune',
    key: 'ondejeune',
    by: 'disease',
    seconds: 2.6,
  },
  {
    host: 'ondejeune',
    key: 'ondejeuneReply',
    by: 'host',
    seconds: 2.6,
  },
  {
    host: 'caillou',
    key: 'caillou',
    by: 'disease',
    seconds: 2.4,
  },
  {
    host: 'caillou',
    key: 'caillouReply',
    by: 'host',
    seconds: 2.6,
  },
  {
    host: 'sachatte',
    key: 'sachatte',
    by: 'disease',
    seconds: 2.6,
  },
  {
    host: 'sachatte',
    key: 'sachatteReply',
    by: 'host',
    seconds: 3.8,
  },
  {
    host: 'pascal-proute',
    key: 'proute',
    by: 'disease',
    seconds: 2.4,
  },
  {
    host: 'pascal-proute',
    key: 'prouteFull',
    by: 'disease',
    seconds: 1.6,
  },
  {
    host: 'pascal-proute',
    key: 'prouteReply',
    by: 'host',
    seconds: 3.4,
  },
]
const NAMES: Record<string, string> = {
  'ondejeune': 'Ondéjeune',
  'caillou': 'Caillou',
  'sachatte': 'Sachatte',
  'pascal-proute': 'Pascal Proute',
}
const PITCH: Record<string, number> = {
  'ondejeune': 62,
  'caillou': 55,
  'sachatte': 66,
  'pascal-proute': 58,
}
const BREATH = 0.9

const { t } = useI18n()
const { score, burst, shake, next, at, every, speak } = useAnomalyScene()
const key = (k: string) => t(`components.finale.Cinematic.escape.${k}`)

const index = ref(0)
const beat = computed(() => BEATS[index.value])
/** Position de la spore dans la scène, de 0 à 1. */
const spot = ref({ x: 0.5, y: 0.4 })
const taunt = ref('')
let hits = 0

function play(i: number) {
  const previous = BEATS[i - 1]
  index.value = i
  taunt.value = ''
  const { key: id, by, seconds, host } = BEATS[i]
  if (previous?.host !== host) {
    burst('#b83dff')
    score.tone(50, 0.5, { vol: 0.14, to: 86, wet: 0.5 })
    score.noise(0.4, 0.2, 2400, 'bandpass')
  }
  if (by === 'host') {
    // La spore recule, l'hôte répond : un claquement, puis sa voix.
    spot.value = {
      x: i % 2
        ? 0.96
        : 0.04,
      y: 0.06,
    }
    score.snare(0.3)
    score.kick(0.7)
    shake()
    speak(key(id), seconds, PITCH[host])
    return
  }
  spot.value = {
    x: i % 4 < 2
      ? 0.85
      : 0.15,
    y: 0.45,
  }
  speak(key(id), seconds, 40, 'murmur')
}

function chase() {
  spot.value = {
    x: Math.random(),
    y: Math.random() * 0.85,
  }
  taunt.value = key(`taunt${hits++ % 3}`)
  score.tone(70, 0.16, { type: 'sawtooth', vol: 0.14, to: 92 })
  score.tone(90, 0.2, {
    type: 'triangle',
    vol: 0.1,
    to: 62,
    wet: 0.4,
  }, 0.12)
  shake()
}

onMounted(() => {
  score.music(16, 2)
  // Elle couine en sautillant.
  let step = 0
  every(312, () => {
    score.tone(74 + [0, 3, 7, 6][step++ % 4], 0.07, { type: 'square', vol: 0.035 })
  })
  let seconds = 0.6
  BEATS.forEach((line, i) => {
    at(seconds / 0.625, () => play(i))
    seconds += line.seconds + BREATH
  })
  at((seconds + 0.8) / 0.625, next)
})
</script>

<template>
  <FinaleFrame :speaker="beat.by === 'host' ? NAMES[beat.host] : t('components.finale.Cinematic.whoDisease')" class="escape">
    <template #top>
      <p class="anomaly-kicker">
        {{ key('title') }}
      </p>
    </template>
    <div :key="beat.host" class="host anomaly-pop">
      <CharacterImage :id="beat.host" :alt="NAMES[beat.host]" />
    </div>
    <div class="track">
      <button type="button" class="spore" :style="{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%` }" :aria-label="key('hint')" @pointerdown.prevent="chase" @keydown.enter.prevent="chase">
        <FinaleVirus />
      </button>
    </div>
    <template #caption>
      <span v-if="taunt">{{ taunt }}</span>
      <AnomalySpoken v-else :key="beat.key" :text="key(beat.key)" :seconds="beat.seconds" />
    </template>
    <template #action>
      <p class="hint">
        {{ key('hint') }}
      </p>
    </template>
  </FinaleFrame>
</template>

<style scoped>
.escape {
  background: #130a24;
}
.host {
  position: absolute;
  inset: 4% 18% 0;
}
.track {
  --size: 24cqmin;
  position: absolute;
  inset: 0 var(--size) var(--size) 0;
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
    left 0.45s cubic-bezier(0.3, 1.6, 0.5, 1),
    top 0.45s cubic-bezier(0.3, 1.6, 0.5, 1);
}
.spore svg {
  width: 100%;
  height: 100%;
  animation: wob 0.28s infinite alternate;
}
.hint {
  font-family: var(--vhs);
  font-size: max(19px, 4cqmin);
  color: #d7bfff;
}
@keyframes wob {
  from {
    transform: rotate(-7deg) scale(1.04, 0.95);
  }
  to {
    transform: rotate(7deg) scale(0.95, 1.06);
  }
}
</style>
