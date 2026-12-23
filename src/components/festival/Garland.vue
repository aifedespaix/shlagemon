<script setup lang="ts">
/** Guirlande plate en haut de la scène à Noël ; un tronçon disjoncte de temps en temps. */
const { edition } = useFestival()
const reduced = useReducedMotion()
const shown = computed(() => edition.value?.festival.id === 'noel' && !reduced.value)
</script>

<template>
  <div v-if="shown" class="garland" aria-hidden="true" data-test="noel-garland">
    <span v-for="i in 24" :key="i" class="garland-bulb" />
  </div>
</template>

<style scoped>
.garland {
  position: absolute;
  inset: 0 0 auto;
  display: flex;
  justify-content: space-between;
  padding: 0 6px;
  border-top: 2px solid #166534;
  overflow: hidden;
  height: 12px;
  z-index: 25;
  pointer-events: none;
}
.garland-bulb {
  flex: none;
  width: 5px;
  height: 7px;
  border-radius: 40% 40% 50% 50%;
  background: #ef4444;
  animation: garland-blink 2.4s steps(1) infinite;
}
.garland-bulb:nth-child(even) {
  margin-top: 2px;
}
.garland-bulb:nth-child(4n + 2) {
  background: #facc15;
  animation-delay: -0.6s;
}
.garland-bulb:nth-child(4n + 3) {
  background: #22c55e;
  animation-delay: -1.2s;
}
.garland-bulb:nth-child(4n) {
  background: #3b82f6;
  animation-delay: -1.8s;
}
/* Le faux contact : quelques ampoules voisines grésillent ensemble. */
.garland-bulb:nth-child(n + 15):nth-child(-n + 19) {
  animation: garland-short 7s steps(1) infinite;
}
@keyframes garland-blink {
  50% {
    opacity: 0.45;
  }
}
@keyframes garland-short {
  70%,
  74%,
  80% {
    opacity: 0.15;
  }
  72%,
  77%,
  90% {
    opacity: 1;
  }
}
</style>
