<script setup lang="ts">
/**
 * Effet du temps sur le décor : des aplats et des traits discrets, animés par
 * la seule transformation. Purement décoratif.
 */
const weather = useWeatherStore()
const arena = useArenaStore()
const laboratory = useLaboratoryStore()
const shown = computed(() => weather.active && !arena.inBattle && !laboratory.isLegendaryBattleActive)
</script>

<template>
  <template v-if="shown">
    <WeatherSnowfall v-if="weather.id === 'snow'" />
    <WeatherStreaks v-else-if="weather.id === 'rain' || weather.id === 'wind'" :kind="weather.id" />
    <div v-else-if="weather.id !== 'clear'" class="weather" :class="`is-${weather.id}`" />
    <div v-if="weather.night" class="weather-night" />
  </template>
</template>

<style scoped>
.weather,
.weather-night {
  position: absolute;
  inset: 0;
}
.weather::before {
  content: '';
  position: absolute;
  inset: -200px;
}
.is-fog::before {
  background: repeating-linear-gradient(
    180deg,
    rgb(226 232 240 / 0) 0,
    rgb(226 232 240 / 0.75) 50px,
    rgb(226 232 240 / 0) 100px
  );
  animation: drift-fog 9s ease-in-out infinite alternate;
}
.is-heat {
  background: linear-gradient(180deg, rgb(251 146 60 / 0.45), rgb(251 146 60 / 0.08) 60%, rgb(234 88 12 / 0.28));
}
.weather-night {
  background: linear-gradient(180deg, rgb(30 27 75 / 0.5), rgb(30 27 75 / 0.2));
}
/* Chaque boucle avance d'une tuile entière, sans à-coup. */
@keyframes drift-fog {
  to {
    transform: translateY(60px);
  }
}
html.reduce-motion .weather::before {
  animation: none;
}
</style>
