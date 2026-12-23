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
    <div v-if="weather.id !== 'clear'" class="weather" :class="`is-${weather.id}`" />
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
.is-rain {
  rotate: 12deg;
}
.is-rain::before {
  background-image:
    linear-gradient(transparent 0 40%, rgb(30 64 175 / 0.45) 50% 90%, transparent 100%),
    linear-gradient(transparent 0 50%, rgb(30 64 175 / 0.3) 60% 90%, transparent 100%);
  background-size:
    1.5px 50px,
    1.5px 40px;
  background-position:
    0 0,
    17px 23px;
  background-repeat: repeat;
  -webkit-mask: repeating-linear-gradient(90deg, #000 0 1.5px, transparent 1.5px 29px);
  mask: repeating-linear-gradient(90deg, #000 0 1.5px, transparent 1.5px 29px);
  animation: fall-rain 0.5s linear infinite;
}
.is-snow::before {
  background-image:
    radial-gradient(circle, #fff 0 2.5px, transparent 3px), radial-gradient(circle, #fff 0 1.5px, transparent 2px),
    radial-gradient(circle, #fff 0 2px, transparent 2.5px);
  background-size:
    100px 100px,
    50px 100px,
    100px 50px;
  background-position:
    0 0,
    27px 61px,
    73px 19px;
  animation: fall-snow 7s linear infinite;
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
.is-wind::before {
  background-image: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.85), transparent);
  background-size: 200px 2px;
  -webkit-mask: repeating-linear-gradient(180deg, #000 0 2px, transparent 2px 47px);
  mask: repeating-linear-gradient(180deg, #000 0 2px, transparent 2px 47px);
  animation: blow 1.2s linear infinite;
}
.is-heat {
  background: linear-gradient(180deg, rgb(251 146 60 / 0.45), rgb(251 146 60 / 0.08) 60%, rgb(234 88 12 / 0.28));
}
.weather-night {
  background: linear-gradient(180deg, rgb(30 27 75 / 0.5), rgb(30 27 75 / 0.2));
}
/* Chaque boucle avance d'une tuile entière, sans à-coup. */
@keyframes fall-rain {
  to {
    transform: translateY(200px);
  }
}
@keyframes fall-snow {
  to {
    transform: translateY(100px);
  }
}
@keyframes drift-fog {
  to {
    transform: translateY(60px);
  }
}
@keyframes blow {
  to {
    transform: translateX(200px);
  }
}
html.reduce-motion .weather::before {
  animation: none;
}
</style>
