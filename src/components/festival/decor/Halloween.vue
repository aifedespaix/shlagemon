<script setup lang="ts">
/** Quelques chauves-souris plates qui traversent l'écran, et le bandeau citrouille. Purement décoratif. */
const reduced = useReducedMotion()
/** Hauteur (%), taille (px), durée (s) et retard (s) de chaque chauve-souris. */
const bats = [
  [13, 46, 17, -3],
  [30, 32, 23, -9],
  [52, 26, 29, -18],
  [7, 30, 21, -14],
] as const
</script>

<template>
  <div v-if="!reduced" class="bats" aria-hidden="true" data-test="halloween-bats">
    <span
      v-for="([top, size, duration, delay], i) in bats"
      :key="i"
      class="bat"
      :class="{ 'bat-back': i % 2 }"
      :style="{ top: `${top}%`, animationDuration: `${duration}s`, animationDelay: `${delay}s` }"
    >
      <svg viewBox="0 0 40 20" :width="size" :height="size / 2">
        <path d="M17 7l.5-4 1.5 2h2l1.500-2 .5 4C27 2 34 1 39 4c-3 2-4 5-3 10-2-3-5-3-6 0-2-3-5-2-6 1-2 0-3 2-4 4-1-2-2-4-4-4-1-3-4-4-6-1-1-3-4-3-6 0C5 9 4 6 1 4c5-3 12-2 16 3z" fill="currentColor" />
      </svg>
    </span>
  </div>
</template>

<style scoped>
.bats {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 40;
  color: rgb(46 26 71 / 0.75);
}
:global(.dark .bats) {
  color: rgb(196 165 240 / 0.7);
}
/* Chaque ligne fait toute la largeur : la translation va d'un bord à l'autre. */
.bat {
  position: absolute;
  left: 0;
  width: 100%;
  animation: bat-fly linear infinite;
  will-change: transform;
}
/* Une sur deux vole dans l'autre sens. */
.bat-back {
  animation-direction: reverse;
}
.bat svg {
  display: block;
  animation: bat-flap 0.32s ease-in-out infinite alternate;
}
@keyframes bat-fly {
  0% {
    transform: translate(-30px, 0);
  }
  25% {
    transform: translate(24%, 30px);
  }
  50% {
    transform: translate(50%, -6px);
  }
  75% {
    transform: translate(74%, 26px);
  }
  100% {
    transform: translate(100%, 0);
  }
}
@keyframes bat-flap {
  to {
    transform: scaleY(0.6);
  }
}
</style>

<style>
[data-festival='halloween'] {
  background: linear-gradient(180deg, rgb(230 126 34 / 0.24), rgb(110 60 160 / 0.16));
  box-shadow: inset 0 2px 0 rgb(230 126 34 / 0.8);
}
</style>
