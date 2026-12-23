<script setup lang="ts">
/** Neige fine de Noël et givre sur le bandeau du journal. Purement décoratif. */
const reduced = useReducedMotion()
const weather = useWeatherStore()
// La météo du jeu a déjà sa neige ou sa pluie : pas de seconde couche.
const snowing = computed(() => !reduced.value
  && !(weather.active && (weather.id === 'snow' || weather.id === 'rain')))
</script>

<template>
  <div v-if="snowing" class="xmas-snow" aria-hidden="true" data-test="noel-snow">
    <div class="xmas-snow-flakes" />
  </div>
</template>

<style scoped>
.xmas-snow {
  --flake: rgb(100 140 190 / 0.55);
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 40;
}
:global(.dark .xmas-snow) {
  --flake: rgb(255 255 255 / 0.65);
}
.xmas-snow-flakes {
  position: absolute;
  inset: -240px 0 0;
  background-image:
    radial-gradient(circle, var(--flake) 0 1.6px, transparent 2.2px),
    radial-gradient(circle, var(--flake) 0 1px, transparent 1.6px),
    radial-gradient(circle, var(--flake) 0 1.2px, transparent 1.8px);
  background-size:
    120px 240px,
    80px 120px,
    160px 80px;
  background-position:
    0 0,
    37px 71px,
    103px 29px;
  animation: xmas-fall 16s linear infinite;
  will-change: transform;
}
/* Une tuile entière (240 px) par boucle : pas d'à-coup. */
@keyframes xmas-fall {
  to {
    transform: translateY(240px);
  }
}
</style>

<style>
[data-festival='noel'] {
  background: linear-gradient(180deg, rgb(125 170 220 / 0.28), rgb(125 170 220 / 0.04) 70%);
  box-shadow: inset 0 2px 0 rgb(186 218 245 / 0.9);
}
</style>
