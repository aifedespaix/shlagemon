<script setup lang="ts">
/** Égaliseur plat en bas de la scène pendant la Fête de la musique. Purement décoratif. */
const { edition } = useFestival()
const reduced = useReducedMotion()
const shown = computed(() => edition.value?.festival.id === 'fete-de-la-musique' && !reduced.value)
</script>

<template>
  <div v-if="shown" class="equalizer" aria-hidden="true" data-test="music-equalizer">
    <span v-for="i in 32" :key="i" class="equalizer-bar" />
  </div>
</template>

<style scoped>
.equalizer {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 28px;
  padding: 0 2px;
  opacity: 0.45;
  pointer-events: none;
}
.equalizer-bar {
  flex: 1;
  height: 100%;
  background: #6c5ce7;
  transform-origin: bottom;
  animation: equalizer-beat 0.96s ease-in-out infinite alternate;
}
.equalizer-bar:nth-child(3n) {
  animation-duration: 0.48s;
  animation-delay: -0.2s;
}
.equalizer-bar:nth-child(4n + 1) {
  animation-duration: 0.72s;
  animation-delay: -0.55s;
}
.equalizer-bar:nth-child(5n + 2) {
  animation-delay: -0.8s;
}
@keyframes equalizer-beat {
  from {
    transform: scaleY(0.15);
  }
  to {
    transform: scaleY(1);
  }
}
</style>
