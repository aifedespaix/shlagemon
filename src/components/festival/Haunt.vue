<script setup lang="ts">
/** Toiles d'araignée dans les coins de la scène et brume basse à Halloween. */
const { edition, quests } = useFestival()
const reduced = useReducedMotion()
const weather = useWeatherStore()
const shown = computed(() => edition.value?.festival.id === 'halloween' && quests.value.length > 0 && !reduced.value)
// La météo du jeu a déjà son brouillard : pas de seconde couche.
const misty = computed(() => !(weather.active && weather.id === 'fog'))
</script>

<template>
  <div v-if="shown" class="haunt" aria-hidden="true" data-test="halloween-haunt">
    <!-- Deux bandes de largeur double : une translation de moitié boucle sans à-coup. -->
    <template v-if="misty">
      <div class="mist mist-back" />
      <div class="mist mist-front" />
    </template>
    <svg v-for="side in ['left', 'right']" :key="side" class="web" :class="`web-${side}`" viewBox="0 0 60 60">
      <path d="M0 0L60 3M0 0L52 28M0 0L36 46M0 0L14 58M20 1Q17 6 17 9Q12 11 12 15Q7 15 5 20M38 2Q32 11 33 18Q24 20 23 30Q13 29 9 39M56 3Q47 15 49 26Q36 29 34 43Q21 40 13 55" />
    </svg>
  </div>
</template>

<style scoped>
.haunt {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  /* Au-dessus de l'entête de zone (z-20), comme la guirlande de Noël. */
  z-index: 25;
}
.web {
  position: absolute;
  top: 0;
  width: 56px;
  height: 56px;
  fill: none;
  stroke: rgb(71 60 95 / 0.55);
  stroke-width: 1;
}
:global(.dark .web) {
  stroke: rgb(226 232 240 / 0.5);
}
.web-left {
  left: 0;
}
.web-right {
  right: 0;
  transform: scaleX(-1);
}
.mist {
  --mist: rgb(190 170 228 / 0.85);
  position: absolute;
  left: 0;
  bottom: 0;
  width: 200%;
  height: 22%;
  max-height: 130px;
  background: radial-gradient(50% 75% at 50% 100%, var(--mist), transparent) 0 100% / 25% 100% repeat-x;
  animation: mist-drift 30s linear infinite;
  will-change: transform;
}
:global(.dark .mist) {
  --mist: rgb(167 139 210 / 0.6);
}
.mist-front {
  height: 13%;
  max-height: 76px;
  background-size: 12.5% 100%;
  animation-duration: 22s;
  animation-direction: reverse;
}
@keyframes mist-drift {
  to {
    transform: translateX(-50%);
  }
}
</style>
