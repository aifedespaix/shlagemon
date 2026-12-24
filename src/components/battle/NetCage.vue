<script setup lang="ts">
/**
 * Filet à cons retombé sur l'ennemi : il reste tant que l'effet tient. Quand le
 * Shlagémon est dans la ball, le filet se resserre autour d'elle.
 */
defineProps<{ tight: boolean }>()

/** Brins partant du nœud, puis rangs qui pendent entre eux. */
const strands = [
  'M50 8 C22 16 8 46 6 84',
  'M50 8 C34 20 25 52 23 91',
  'M50 8 C45 28 40 62 40 94',
  'M50 8 C55 28 60 62 60 94',
  'M50 8 C66 20 75 52 77 91',
  'M50 8 C78 16 92 46 94 84',
]
const rows = [
  'M31 21 Q38 27 43 24 Q50 29 57 24 Q62 27 69 21',
  'M18 37 Q24 45 31 42 Q37 50 45 45 Q50 51 55 45 Q63 50 69 42 Q76 45 82 37',
  'M11 56 Q17 65 26 61 Q32 70 42 65 Q50 72 58 65 Q68 70 74 61 Q83 65 89 56',
  'M7 73 Q14 82 24 78 Q31 87 40 82 Q50 90 60 82 Q69 87 76 78 Q86 82 93 73',
]
const hem = 'M6 84 Q14 94 23 91 Q31 99 40 94 Q50 101 60 94 Q69 99 77 91 Q86 94 94 84'
const weights = [
  [6, 84],
  [23, 91],
  [40, 94],
  [60, 94],
  [77, 91],
  [94, 84],
]
</script>

<template>
  <div class="cage" :class="{ tight }" data-test="net-cage" aria-hidden="true">
    <svg viewBox="0 0 100 104" preserveAspectRatio="xMidYMax meet">
      <g class="mesh">
        <path v-for="d in [...strands, ...rows]" :key="`o${d}`" :d="d" class="edge" />
        <path v-for="d in [...strands, ...rows]" :key="d" :d="d" class="rope" />
      </g>
      <path :d="hem" class="edge thick" />
      <path :d="hem" class="rope thick" />
      <circle v-for="[cx, cy] in weights" :key="cx" :cx="cx" :cy="cy" r="3.2" class="weight" />
      <path d="M50 8 Q55 1 62 3" class="edge thick" />
      <path d="M50 8 Q55 1 62 3" class="rope thick" />
      <circle cx="50" cy="8" r="3.6" class="weight" />
    </svg>
  </div>
</template>

<style scoped>
.cage {
  position: absolute;
  inset: 4% 4% 0;
  z-index: 8;
  pointer-events: none;
  transform-origin: 50% 100%;
  /* `scale` et `translate` : la chute, elle, anime `transform`. */
  transition:
    scale 0.45s cubic-bezier(0.3, 1.3, 0.5, 1),
    translate 0.45s ease;
  /* Le filet tombe quand l'objet lancé arrive. */
  animation: cage-drop 0.62s cubic-bezier(0.3, 0.7, 0.4, 1) 0.5s both;
}
/* Autour de la ball, posée un peu sous le centre de la zone. */
.cage.tight {
  scale: 0.52;
  translate: 0 -18%;
}
svg {
  width: 100%;
  height: 100%;
  overflow: visible;
  transform-origin: 50% 100%;
  /* Le prisonnier se débat deux fois, puis se résigne. */
  animation: cage-struggle 1.1s ease-in-out 1.5s 2;
}
path {
  fill: none;
  stroke-linecap: round;
}
.edge {
  stroke: rgb(30 20 8 / 0.75);
  stroke-width: 2.6;
}
.rope {
  stroke: #f0d9a0;
  stroke-width: 1.2;
}
.edge.thick {
  stroke-width: 4.4;
}
.rope.thick {
  stroke-width: 2.4;
}
.weight {
  fill: #5b6473;
  stroke: #1f2430;
  stroke-width: 1.4;
}
@keyframes cage-drop {
  0% {
    opacity: 0;
    transform: translateY(-55%) scale(1.45, 0.5);
  }
  45% {
    opacity: 1;
    transform: translateY(-12%) scale(1.3, 0.9);
  }
  68% {
    transform: translateY(0) scale(0.92, 1.06);
  }
  84% {
    transform: scale(1.05, 0.94);
  }
  100% {
    opacity: 1;
    transform: none;
  }
}
@keyframes cage-struggle {
  0%,
  100% {
    transform: none;
  }
  20% {
    transform: rotate(-4deg) scale(1.04, 0.97);
  }
  45% {
    transform: rotate(4deg) scale(0.97, 1.04);
  }
  70% {
    transform: rotate(-2deg);
  }
}
:global(html.reduce-motion .cage),
:global(html.reduce-motion .cage svg) {
  animation: none;
  transition: none;
}
</style>
