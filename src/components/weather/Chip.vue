<script setup lang="ts">
import { shlagemonTypes } from '~/data/shlagemons-type'
import { typeIcons } from '~/utils/typeIcons'
import { WEATHER_ICONS } from '~/utils/weather'

/**
 * Pastille du temps qu'il fait : temps, nuit et types favorisés. Un toucher
 * ouvre l'explication. Absente pendant l'anomalie.
 */
const { t } = useI18n()
const weather = useWeatherStore()
const label = computed(() => {
  const names = weather.boosted.map(type => t(shlagemonTypes[type].name)).join(', ')
  const sky = t(`components.weather.Chip.${weather.id}`)
  const when = weather.night
    ? `${sky}, ${t('components.weather.Chip.night')}`
    : sky
  return names
    ? `${when} : ${names} +20 %`
    : when
})
</script>

<template>
  <button
    v-if="weather.active"
    v-tooltip="label"
    type="button"
    class="weather-chip"
    :aria-label="label"
    @click="weather.detailsOpen = true"
  >
    <span class="wc-sky" :class="WEATHER_ICONS[weather.id]" aria-hidden="true" />
    <span v-if="weather.night" class="i-carbon-moon wc-moon" aria-hidden="true" />
    <span v-if="!weather.boosted.length" class="wc-calm">{{ t(`components.weather.Chip.${weather.id}`) }}</span>
    <span
      v-for="type in weather.boosted"
      :key="type"
      class="wc-type"
      :style="{ backgroundColor: shlagemonTypes[type].color }"
      aria-hidden="true"
    >
      <span :class="typeIcons[type]" />
    </span>
  </button>
</template>

<style scoped>
.weather-chip {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 26px;
  padding: 0 7px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 700;
  color: var(--sc-fg);
  background: var(--sc-glass);
  backdrop-filter: blur(8px);
  box-shadow: var(--sc-shadow);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.wc-sky,
.wc-moon {
  width: 16px;
  height: 16px;
}
.wc-type {
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  color: #14121d;
  font-size: 11px;
}
.wc-calm {
  opacity: 0.8;
}
@media (hover: hover) {
  .weather-chip:hover {
    filter: brightness(1.06);
  }
}
.weather-chip:focus-visible {
  outline: 3px solid var(--sc-focus);
}
</style>
