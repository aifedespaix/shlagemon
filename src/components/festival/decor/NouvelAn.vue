<script setup lang="ts">
/**
 * Nouvel An : une volée de cotillons à l'ouverture du jeu, puis des feux
 * d'artifice discrets le 31 et le 1er. Des aplats, rien que de la
 * transformation et de l'opacité.
 */
const reduced = useReducedMotion()
const store = useFestivalStore()

const COLORS = [
  '#8e44ad',
  '#f1c40f',
  '#e84393',
  '#16a085',
  '#3498db',
]
const color = (i: number) => COLORS[i % COLORS.length]
/** Pseudo-hasard stable : même volée à chaque rendu. */
const spread = (i: number, mod: number) => (i * 37 + 11) % mod

const confetti = Array.from({ length: 42 }, (_, i) => ({
  'left': `${(i * 100) / 42 + (spread(i, 5) - 2)}%`,
  'background': color(i),
  'animationDelay': `${spread(i, 23) / 20}s`,
  'animationDuration': `${2.2 + spread(i, 13) / 10}s`,
  '--drift': `${spread(i, 81) - 40}px`,
  '--spin': `${360 + spread(i, 540)}deg`,
}))

const bursts = [
  { left: '18%', top: '16%', delay: 0 },
  { left: '78%', top: '11%', delay: 1.4 },
  { left: '52%', top: '27%', delay: 2.8 },
]
const rays = Array.from({ length: 12 }, (_, i) => i * 30)

const fireworks = computed(() => {
  const date = new Date(store.now)
  return (date.getMonth() === 11 && date.getDate() === 31) || (date.getMonth() === 0 && date.getDate() === 1)
})

const party = ref(false)
let waiting: ReturnType<typeof setInterval> | undefined
let done: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  // La volée attend que les fenêtres d'accueil soient fermées pour se voir.
  waiting = setInterval(() => {
    if (document.querySelector('dialog[open]'))
      return
    clearInterval(waiting)
    party.value = true
    done = setTimeout(() => (party.value = false), 5000)
  }, 800)
})
onBeforeUnmount(() => {
  clearInterval(waiting)
  clearTimeout(done)
})
</script>

<template>
  <div v-if="!reduced" class="new-year" aria-hidden="true" data-test="new-year-decor">
    <template v-if="party">
      <span v-for="(style, i) in confetti" :key="i" class="confetti" :style="style" />
    </template>
    <template v-if="fireworks">
      <span
        v-for="(burst, b) in bursts"
        :key="burst.left"
        class="burst"
        :style="{ 'left': burst.left, 'top': burst.top, 'color': color(b), '--delay': `${burst.delay}s` }"
      >
        <span v-for="angle in rays" :key="angle" class="ray" :style="{ rotate: `${angle}deg` }"><i /></span>
      </span>
    </template>
  </div>
</template>

<style scoped>
.new-year {
  position: fixed;
  inset: 0;
  z-index: 45;
  overflow: hidden;
  pointer-events: none;
}
.confetti {
  position: absolute;
  top: -16px;
  width: 7px;
  height: 12px;
  animation: confetti-fall linear both;
}
.burst {
  position: absolute;
}
.ray {
  position: absolute;
}
.ray i {
  position: absolute;
  left: -2px;
  width: 4px;
  height: 12px;
  border-radius: 2px;
  background: currentcolor;
  opacity: 0;
  animation: burst 4.2s ease-out var(--delay) infinite;
}
@keyframes confetti-fall {
  to {
    transform: translate(var(--drift), 105vh) rotate(var(--spin));
  }
}
@keyframes burst {
  0% {
    transform: translateY(-6px) scaleY(0.4);
    opacity: 0;
  }
  6% {
    opacity: 0.85;
  }
  26% {
    transform: translateY(-60px) scaleY(0.7);
    opacity: 0;
  }
  100% {
    opacity: 0;
  }
}
</style>
