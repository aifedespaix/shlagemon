<script setup lang="ts">
/** Fanions bleu, blanc, rouge tendus en haut de la scène pour le 14 juillet. */
const { edition, quests } = useFestival()
const reduced = useReducedMotion()
const shown = computed(() => edition.value?.festival.id === 'quatorze-juillet' && quests.value.length > 0 && !reduced.value)
</script>

<template>
  <div v-if="shown" class="bunting" aria-hidden="true" data-test="bastille-bunting">
    <span v-for="i in 27" :key="i" class="pennant" />
  </div>
</template>

<style scoped>
.bunting {
  position: absolute;
  inset: 0 0 auto;
  display: flex;
  justify-content: space-between;
  padding: 0 4px;
  height: 14px;
  overflow: hidden;
  border-top: 2px solid #64748b;
  z-index: 25;
  pointer-events: none;
}
.pennant {
  flex: none;
  width: 9px;
  height: 11px;
  background: #2d5bd1;
  clip-path: polygon(0 0, 100% 0, 50% 100%);
  transform-origin: 50% 0;
  animation: pennant-wave 2.6s ease-in-out infinite alternate;
}
.pennant:nth-child(3n + 2) {
  background: #f8fafc;
  animation-delay: -0.9s;
}
.pennant:nth-child(3n) {
  background: #dc2626;
  animation-delay: -1.7s;
}
@keyframes pennant-wave {
  from {
    transform: skewX(-12deg);
  }
  to {
    transform: skewX(12deg) scaleY(0.85);
  }
}
</style>
