<script setup lang="ts">
/**
 * Quelques notes plates qui montent en se dandinant ; une sur sept est fausse et
 * retombe. L'égaliseur est dans la scène (`festival/Equalizer.vue`).
 */
const reduced = useReducedMotion()
/** Position (%), taille (px), durée (s), retard (s) et icône de chaque note. */
const notes = [
  [8, 16, 12, 0, 'i-mdi:music-note'],
  [
    22,
    12,
    16,
    -7,
    'i-mdi:music-note-eighth',
  ],
  [39, 18, 14, -3, 'i-mdi:music'],
  [55, 12, 18, -12, 'i-mdi:music-note'],
  [
    71,
    16,
    13,
    -6,
    'i-mdi:music-note-eighth',
  ],
  [88, 14, 17, -10, 'i-mdi:music'],
] as const
</script>

<template>
  <div v-if="!reduced" class="fete-notes" aria-hidden="true" data-test="fete-musique-decor">
    <span
      v-for="([left, size, duration, delay, icon], i) in notes"
      :key="i"
      class="fete-note"
      :style="{ left: `${left}%`, animationDuration: `${duration}s`, animationDelay: `${delay}s` }"
    >
      <span class="block" :class="icon" :style="{ width: `${size}px`, height: `${size}px` }" />
    </span>
    <span class="fete-note fete-note--fausse">
      <span class="i-mdi:music-note-off block h-4 w-4" />
    </span>
  </div>
</template>

<style scoped>
.fete-notes {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 40;
  color: #6c5ce7;
}
/* Chaque colonne fait toute la hauteur : la translation va d'un bord à l'autre. */
.fete-note {
  position: absolute;
  top: 0;
  height: 100%;
  opacity: 0.5;
  transform: translateY(100%);
  animation: fete-note-rise linear infinite;
  will-change: transform;
}
.fete-note--fausse {
  left: 63%;
  color: #e17055;
  animation: fete-note-flop 11s ease-in-out infinite;
  animation-delay: -4s;
}
@keyframes fete-note-rise {
  0% {
    transform: translate(0, 100%);
  }
  25% {
    transform: translate(12px, 72%);
  }
  50% {
    transform: translate(-8px, 45%);
  }
  75% {
    transform: translate(10px, 18%);
  }
  100% {
    transform: translate(0, -10%);
  }
}
/* La fausse note monte, hésite et retombe. */
@keyframes fete-note-flop {
  0% {
    transform: translate(0, 100%) rotate(0deg);
  }
  45% {
    transform: translate(10px, 60%) rotate(0deg);
  }
  55% {
    transform: translate(6px, 62%) rotate(40deg);
  }
  100% {
    transform: translate(-4px, 110%) rotate(160deg);
  }
}
</style>

<style>
[data-festival='fete-de-la-musique'] {
  background: linear-gradient(180deg, rgb(108 92 231 / 0.24), rgb(108 92 231 / 0.04) 70%);
}
</style>
