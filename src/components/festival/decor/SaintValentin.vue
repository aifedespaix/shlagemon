<script setup lang="ts">
/** Quelques cœurs plats qui montent pour la Saint-Valentin. Purement décoratif. */
const reduced = useReducedMotion()
/** Position (%), taille (px), durée (s) et retard (s) de chaque cœur. */
const hearts = [
  [6, 14, 13, 0],
  [19, 10, 17, -9],
  [33, 18, 15, -4],
  [48, 11, 19, -13],
  [63, 15, 14, -7],
  [78, 10, 18, -2],
  [91, 17, 16, -11],
] as const
</script>

<template>
  <div v-if="!reduced" class="valentine-hearts" aria-hidden="true" data-test="saint-valentin-hearts">
    <span
      v-for="([left, size, duration, delay], i) in hearts"
      :key="i"
      class="valentine-heart"
      :style="{ left: `${left}%`, animationDuration: `${duration}s`, animationDelay: `${delay}s` }"
    >
      <span class="i-mdi:heart block" :style="{ width: `${size}px`, height: `${size}px` }" />
    </span>
  </div>
</template>

<style scoped>
.valentine-hearts {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 40;
  color: #e84393;
}
/* Chaque colonne fait toute la hauteur : la translation va d'un bord à l'autre. */
.valentine-heart {
  position: absolute;
  top: 0;
  height: 100%;
  opacity: 0.45;
  animation: valentine-rise linear infinite;
  will-change: transform;
}
@keyframes valentine-rise {
  from {
    transform: translate(0, 100%);
  }
  50% {
    transform: translate(10px, 45%);
  }
  to {
    transform: translate(0, -10%);
  }
}
</style>

<style>
[data-festival='saint-valentin'] {
  background: linear-gradient(180deg, rgb(232 67 147 / 0.22), rgb(232 67 147 / 0.04) 70%);
}
</style>
