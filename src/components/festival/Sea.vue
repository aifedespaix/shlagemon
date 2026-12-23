<script setup lang="ts">
/** Mer en aplat au bas de la scène pendant l'été, avec un surfeur sur matelas gonflable. */
const { edition, quests } = useFestival()
const reduced = useReducedMotion()
const shown = computed(() => edition.value?.festival.id === 'ete' && quests.value.length > 0 && !reduced.value)
</script>

<template>
  <div v-if="shown" class="sea" aria-hidden="true" data-test="ete-sea">
    <!-- Deux vagues de largeur double : une translation de moitié boucle sans à-coup. -->
    <svg class="sea-wave sea-back" viewBox="0 0 800 40" preserveAspectRatio="none">
      <path d="M0 14q50-12 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0V40H0Z" />
    </svg>
    <div class="sea-surfer">
      <svg viewBox="0 0 34 22" width="48" height="31">
        <circle cx="17" cy="4" r="3.5" fill="#c2410c" />
        <path d="M17 8v6M17 9l-7-3M17 9l7 1M17 14l-5 4M17 14l6 3" stroke="#c2410c" stroke-width="2.2" stroke-linecap="round" fill="none" />
        <rect x="3" y="17" width="28" height="5" rx="2.5" fill="#ec4899" />
        <path d="M10 17v5M17 17v5M24 17v5" stroke="#fbcfe8" stroke-width="1.2" />
      </svg>
    </div>
    <svg class="sea-wave sea-front" viewBox="0 0 800 40" preserveAspectRatio="none">
      <path d="M0 16q50 12 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0V40H0Z" />
    </svg>
  </div>
</template>

<style scoped>
.sea {
  position: absolute;
  inset: auto 0 0;
  height: 26%;
  max-height: 150px;
  overflow: hidden;
}
.sea-wave {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 200%;
  animation: sea-roll linear infinite;
  will-change: transform;
}
.sea-wave path {
  stroke: rgb(255 255 255 / 0.7);
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}
.sea-back {
  height: 100%;
  fill: rgb(14 165 233 / 0.5);
  animation-duration: 14s;
}
.sea-front {
  height: 66%;
  fill: rgb(2 132 199 / 0.65);
  animation-duration: 9s;
  animation-direction: reverse;
}
.sea-surfer {
  position: absolute;
  left: 0;
  bottom: 42%;
  width: 100%;
  animation: sea-cross 26s linear infinite;
}
.sea-surfer svg {
  display: block;
  animation: sea-bob 1.8s ease-in-out infinite alternate;
}
@keyframes sea-roll {
  to {
    transform: translateX(-50%);
  }
}
@keyframes sea-cross {
  from {
    transform: translateX(-40px);
  }
  to {
    transform: translateX(100%);
  }
}
@keyframes sea-bob {
  from {
    transform: translateY(-3px) rotate(-7deg);
  }
  to {
    transform: translateY(2px) rotate(6deg);
  }
}
</style>
