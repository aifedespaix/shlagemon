<script setup lang="ts">
import { allShlagemons } from '~/data/shlagemons'
import FinaleFrame from '../Frame.vue'

/** Les cuves cassent une à une, de plus en plus vite, et les copies s'évaporent. */
const COUNT = 24
const TALK_SECONDS = 3.2

const { t } = useI18n()
const { score, crew, landscape, burst, shake, next, at, speak } = useAnomalyScene()

const total = allShlagemons.length
const broken = ref(0)
const talking = ref(false)
const left = computed(() => Math.round(total * (1 - broken.value / COUNT)))
const vats = computed(() => Array.from({ length: COUNT }, (_, i) => crew.value[i % crew.value.length]))
/** Ordre de casse, en désordre mais toujours le même. */
const order = Array.from({ length: COUNT }, (_, i) => (i * 7) % COUNT)
const rank = order.reduce<number[]>((list, vat, i) => {
  list[vat] = i
  return list
}, [])

function crack(i: number) {
  broken.value = i + 1
  score.noise(0.28, 0.32, 3800, 'highpass')
  score.tone(86 + (i * 5) % 14, 0.3, { type: 'triangle', vol: 0.12, wet: 0.6 })
  score.tone(93 + (i * 3) % 11, 0.22, { type: 'sine', vol: 0.09, wet: 0.6 }, 0.05)
  score.kick(0.3 + i / COUNT * 0.6)
  if (i % 6 === 5)
    shake()
}

onMounted(() => {
  let beat = 2
  for (let i = 0; i < COUNT; i++) {
    at(beat, () => crack(i))
    beat += Math.max(0.25, 1.3 - i * 0.09)
  }
  at(beat - 4, () => score.riser(4))
  at(beat + 0.5, () => {
    burst('#b83dff')
    score.boom()
  })
  at(beat + 3, () => {
    talking.value = true
    score.music(2, 1)
    speak(t('components.finale.Cinematic.vats.merdant'), TALK_SECONDS, 52)
  })
  at(beat + 10, next)
})
</script>

<template>
  <FinaleFrame :speaker="t('components.finale.Cinematic.whoMerdant')" class="vats">
    <template #top>
      <p class="anomaly-kicker">
        {{ t('components.finale.Cinematic.vats.title') }}
      </p>
      <p class="count anomaly-heavy">
        {{ left }} <small>{{ t('components.finale.Cinematic.vats.left') }}</small>
      </p>
    </template>
    <div v-if="!talking" class="grid" :class="{ wide: landscape }" aria-hidden="true">
      <span v-for="(mon, i) in vats" :key="i" class="vat" :class="{ broken: broken > rank[i] }">
        <span class="ghost"><ShlagemonImage :id="mon.id" shiny /></span>
      </span>
    </div>
    <div v-else class="sat anomaly-pop">
      <CharacterImage id="prof-merdant" :alt="t('components.finale.Cinematic.whoMerdant')" />
    </div>
    <template v-if="talking" #caption>
      <AnomalySpoken :text="t('components.finale.Cinematic.vats.merdant')" :seconds="TALK_SECONDS" />
    </template>
  </FinaleFrame>
</template>

<style scoped>
.vats {
  background: #061311;
}
.count {
  font-size: max(30px, 8cqmin);
  color: var(--green);
  font-variant-numeric: tabular-nums;
}
.count small {
  font-size: 0.45em;
}
.grid {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-template-rows: repeat(6, minmax(0, 1fr));
  gap: 1.2cqmin;
}
.grid.wide {
  grid-template-columns: repeat(8, minmax(0, 1fr));
  grid-template-rows: repeat(3, minmax(0, 1fr));
}
.vat {
  position: relative;
  min-height: 0;
  border: 2px solid #3fd9b0;
  border-radius: 999px 999px 8px 8px;
  background: #0f3a32;
}
.ghost {
  position: absolute;
  inset: 8%;
  transition:
    opacity 0.6s,
    transform 0.6s,
    filter 0.3s;
}
.vat.broken {
  border-style: dashed;
  border-color: #2a5a50;
  background: transparent;
  animation: crack 0.3s;
}
.broken .ghost {
  opacity: 0;
  filter: brightness(3) grayscale(1);
  transform: translateY(-60%) scale(1.3);
}
.sat {
  position: absolute;
  inset: 8% 15% 0;
  transform-origin: bottom;
  filter: brightness(0.9);
}
@keyframes crack {
  30% {
    transform: scale(1.14) rotate(5deg);
    background: #fff;
  }
}
</style>
