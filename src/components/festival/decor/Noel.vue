<script setup lang="ts">
/** Neige de Noël sur tout l'écran et givre sur le bandeau du journal. Purement décoratif. */
const weather = useWeatherStore()
// La météo du jeu a déjà sa neige ou sa pluie : pas de seconde couche.
const snowing = computed(() => !(weather.active && (weather.id === 'snow' || weather.id === 'rain')))
</script>

<template>
  <div v-if="snowing" class="xmas-snow" aria-hidden="true" data-test="noel-snow">
    <WeatherSnowfall />
  </div>
</template>

<style scoped>
.xmas-snow {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 40;
}
</style>

<style>
[data-festival='noel'] {
  background: linear-gradient(180deg, rgb(125 170 220 / 0.28), rgb(125 170 220 / 0.04) 70%);
  box-shadow: inset 0 2px 0 rgb(186 218 245 / 0.9);
}
</style>
