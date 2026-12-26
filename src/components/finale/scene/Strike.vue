<script setup lang="ts">
import FinaleFrame from '../Frame.vue'

/** Le dernier coup : la maladie veut discuter, on maintient pour l'achever. */
const HOLD_SECONDS = 4.5
const SECONDS = { wait: 2.2, lesson: 4.4 }

const { t } = useI18n()
const { score, crew, burst, shake, pulse, next, at, every, clear, speak } = useAnomalyScene()
const key = (k: string) => t(`components.finale.Cinematic.strike.${k}`)

const power = ref(0)
const held = ref(false)
const line = ref<'' | 'wait' | 'lesson'>('')
const struck = ref(false)
const button = ref<{ wave: () => void } | null>(null)

function say(which: 'wait' | 'lesson') {
  line.value = which
  speak(key(which), SECONDS[which], 40, 'murmur')
}

function strike() {
  struck.value = true
  held.value = false
  line.value = ''
  clear()
  score.cut()
  burst()
  shake()
  score.boom()
  score.kick(1)
  score.snare(0.5)
  for (let i = 0; i < 18; i++)
    score.tone(88 - i * 3, 0.16, { type: 'triangle', vol: 0.1, wet: 0.7 }, 0.15 + i * 0.05)
  // Puis rien : deux temps de vrai silence avant les cuves.
  at(7, next)
}

/** Un battement de cœur, de plus en plus pressé tant qu'on tient. */
let beat = 0
function heart() {
  const mine = ++beat
  const thump = () => {
    if (mine !== beat || struck.value)
      return
    score.kick(held.value ? 0.8 : 0.35)
    score.kick(held.value ? 0.5 : 0.2, 0.17)
    if (held.value) {
      pulse()
      button.value?.wave()
      score.tone(38 + Math.round(power.value * 24), 0.3, { vol: 0.08, cutoff: 900, wet: 0.4 })
    }
    at(held.value
      ? 1.2 - power.value * 0.85
      : 1.9, thump)
  }
  thump()
}
watch(held, () => !struck.value && heart())

onMounted(() => {
  score.tone(22, 9, { vol: 0.14, attack: 2, cutoff: 300 })
  heart()
  at(2.5, () => say('wait'))
  let last = performance.now()
  every(33, () => {
    const now = performance.now()
    const dt = Math.min(0.3, (now - last) / 1000)
    last = now
    power.value = Math.max(0, Math.min(1, power.value + (held.value
      ? dt / HOLD_SECONDS
      : -dt / 9)))
    if (power.value > 0.45 && line.value === 'wait')
      say('lesson')
    if (power.value >= 1) {
      strike()
      return false
    }
  })
})
</script>

<template>
  <FinaleFrame :speaker="t('components.finale.Cinematic.whoDisease')" class="strike" :class="{ struck }" :style="{ '--p': power }">
    <template #backdrop>
      <i class="glow" aria-hidden="true" />
    </template>
    <div class="foe anomaly-sick">
      <CharacterImage id="prof-merdant" :alt="t('components.finale.Cinematic.whoMerdant')" />
    </div>
    <div class="hero" aria-hidden="true">
      <ShlagemonImage :id="crew[0].id" :shiny="crew[0].shiny" :ultra="crew[0].ultra" />
    </div>
    <p v-if="struck" class="boom anomaly-heavy anomaly-slam" aria-hidden="true">
      {{ key('boom') }}
    </p>
    <template v-if="line" #caption>
      <AnomalySpoken :key="line" :text="key(line)" :seconds="SECONDS[line]" mood="murmur" />
    </template>
    <template #action>
      <AnomalyPressButton v-if="!struck" ref="button" v-model="held" :label="held ? key('press') : key('hold')" :progress="power" />
    </template>
  </FinaleFrame>
</template>

<style scoped>
.strike {
  background: #0d0616;
}
.glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 38%, #7c2ae8 0, transparent 62%);
  opacity: calc(0.35 + var(--p) * 0.65);
}
.foe {
  position: absolute;
  inset: 0 12% 16%;
  transform: scale(calc(1 - var(--p) * 0.22)) rotate(calc(var(--p) * 8deg));
  animation: sway 1.6s ease-in-out infinite alternate;
}
.hero {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 34cqmin;
  height: 34cqmin;
  transform: scale(calc(0.8 + var(--p) * 0.7));
  transform-origin: bottom left;
}
.struck :is(.foe, .hero, .glow) {
  opacity: 0;
}
.boom {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 34cqmin;
  color: #fff;
  text-shadow: 1.6cqmin 1.6cqmin 0 #7c2ae8;
}
@keyframes sway {
  from {
    translate: -2cqmin 0;
  }
  to {
    translate: 2cqmin 0;
  }
}
</style>
