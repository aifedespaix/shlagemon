<script setup lang="ts">
/** Quelques mouettes qui traversent l'écran, et le bandeau sable et mer. Purement décoratif. */
const reduced = useReducedMotion()
/** Hauteur (%), taille (px), durée (s) et retard (s) de chaque mouette. */
const gulls = [
  [9, 22, 24, 0],
  [15, 14, 31, -12],
  [23, 18, 28, -21],
] as const
</script>

<template>
  <div v-if="!reduced" class="gulls" aria-hidden="true" data-test="ete-gulls">
    <span
      v-for="([top, size, duration, delay], i) in gulls"
      :key="i"
      class="gull"
      :style="{ top: `${top}%`, animationDuration: `${duration}s`, animationDelay: `${delay}s` }"
    >
      <svg viewBox="0 0 24 10" :width="size" :height="size * 10 / 24">
        <path d="M1 8Q7 0 12 7Q17 0 23 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
    </span>
  </div>
</template>

<style scoped>
.gulls {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 40;
  color: rgb(71 85 105 / 0.7);
}
:global(.dark .gulls) {
  color: rgb(241 245 249 / 0.65);
}
/* Chaque ligne fait toute la largeur : la translation va d'un bord à l'autre. */
.gull {
  position: absolute;
  left: 0;
  width: 100%;
  animation: gull-fly linear infinite;
  will-change: transform;
}
.gull svg {
  display: block;
  animation: gull-flap 0.9s ease-in-out infinite alternate;
}
@keyframes gull-fly {
  from {
    transform: translate(-30px, 0);
  }
  50% {
    transform: translate(48%, 24px);
  }
  to {
    transform: translate(100%, -8px);
  }
}
@keyframes gull-flap {
  to {
    transform: scaleY(0.45);
  }
}
</style>

<style>
[data-festival='ete'] {
  background: linear-gradient(180deg, rgb(14 165 233 / 0.22), rgb(245 200 80 / 0.2));
  box-shadow: inset 0 2px 0 rgb(14 165 233 / 0.7);
}
</style>
