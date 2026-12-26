<script setup lang="ts">
import FinaleFrame from '../Frame.vue'

/** Les enregistrements de Merdant : d'où vient la maladie, et qui l'a nourrie. */
const TAPES = [
  { id: 'text1', day: 'day1', seconds: 3.4 },
  { id: 'text4a', day: 'day4', seconds: 2.6 },
  { id: 'text4b', day: 'day4', seconds: 3.4 },
  { id: 'text9a', day: 'day9', seconds: 3.4 },
  { id: 'text9b', day: 'day9', seconds: 2.8 },
  { id: 'textLater', day: 'later', seconds: 3.6 },
  { id: 'present', day: 'now', seconds: 2.2 },
  { id: 'careful', day: 'now', seconds: 2.6 },
] as const
/** Silence après chaque réplique, en secondes. */
const BREATH = 0.8

const { t } = useI18n()
const { score, crew, burst, shake, next, at, every, speak } = useAnomalyScene()
const key = (k: string) => t(`components.finale.Cinematic.tapes.${k}`)
const { musicBox } = useFinaleMusic(score, every)

const index = ref(0)
const tape = computed(() => TAPES[index.value])
const past = computed(() => tape.value.day !== 'now')

/** Le magnétoscope : un clac, puis du souffle. */
function clunk() {
  score.kick(0.6)
  score.noise(0.09, 0.3, 900, 'bandpass')
  score.radio(0.5, 0.09)
}

function play(i: number) {
  const changed = i === 0 || TAPES[i].day !== TAPES[i - 1].day
  index.value = i
  if (changed)
    clunk()
  const { id, seconds, day } = TAPES[i]
  if (day === 'now' && changed) {
    score.cut()
    burst('#b83dff')
    shake()
  }
  score.tone(day === 'now'
    ? 26
    : 33, seconds + BREATH, { vol: 0.09, attack: 0.8, cutoff: 340 })
  speak(key(id), seconds, id === 'careful'
    ? 52
    : day === 'now'
      ? 38
      : 50, day === 'now' && id === 'present'
    ? 'murmur'
    : 'talk')
}

onMounted(() => {
  musicBox()
  let seconds = 0.4
  TAPES.forEach((line, i) => {
    at(seconds / 0.625, () => play(i))
    seconds += line.seconds + BREATH
  })
  at((seconds + 1) / 0.625, next)
})
</script>

<template>
  <FinaleFrame :speaker="t('components.finale.Cinematic.whoMerdant')" class="tapes" :class="{ now: !past }">
    <template #top>
      <p class="stamp">
        <span v-if="past" class="rec"><i aria-hidden="true" />{{ key('rec') }}</span>{{ key(tape.day) }}
      </p>
    </template>
    <div class="screen">
      <div class="who">
        <CharacterImage id="prof-merdant" :alt="t('components.finale.Cinematic.whoMerdant')" />
      </div>
      <div v-if="tape.day === 'day9'" class="columns" aria-hidden="true">
        <span><b>{{ key('good') }}</b>▮▮▮</span>
        <span><b>{{ key('others') }}</b>▮▮▮▮▮▮</span>
      </div>
      <div v-if="tape.day === 'later'" class="ranked" aria-hidden="true">
        <span v-for="(mon, i) in crew.slice(0, 3)" :key="mon.id">
          <ShlagemonImage :id="mon.id" :shiny="mon.shiny" />
          <b>{{ i + 1 }} · 200 ★</b>
        </span>
      </div>
      <i class="scan" aria-hidden="true" />
    </div>
    <template #caption>
      <AnomalySpoken :key="tape.id" :text="key(tape.id)" :seconds="tape.seconds" />
    </template>
  </FinaleFrame>
</template>

<style scoped>
.tapes {
  background: #0a0a0c;
}
.stamp {
  display: flex;
  align-items: center;
  gap: 14px;
  font-family: var(--vhs);
  font-size: max(21px, 5cqmin);
  letter-spacing: 0.04em;
  white-space: nowrap;
}
.rec {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #ff4d4d;
}
.rec i {
  width: 0.55em;
  height: 0.55em;
  border-radius: 50%;
  background: currentColor;
  animation: blink 1s steps(2) infinite;
}
.screen {
  position: absolute;
  inset: 0;
  margin: auto;
  max-width: 720px;
  overflow: hidden;
  border: 4px solid #2c2c33;
  border-radius: 24px;
  background: #1d2620;
}
.who {
  position: absolute;
  inset: 6% 10% 0;
  filter: grayscale(1) contrast(1.15);
}
.now .screen {
  border-color: var(--violet);
  background: #1c0b2e;
}
.now .who {
  filter: drop-shadow(0 0 3cqmin var(--violet));
}
.scan {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(to bottom, rgb(0 0 0 / 0.35) 0 2px, transparent 2px 5px);
  animation: scan 0.4s linear infinite;
}
.now .scan {
  display: none;
}
.columns,
.ranked {
  position: absolute;
  z-index: 1;
  left: 8px;
  right: 8px;
  bottom: 8px;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-family: var(--vhs);
  font-size: max(17px, 4cqmin);
}
.columns span,
.ranked span {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4px 10px;
  border: 2px solid var(--ink);
  background: #000c;
}
.ranked span {
  flex: 1;
  min-width: 0;
}
.ranked :deep(img) {
  height: 12cqmin;
}
@keyframes blink {
  to {
    opacity: 0;
  }
}
@keyframes scan {
  to {
    background-position: 0 5px;
  }
}
</style>
