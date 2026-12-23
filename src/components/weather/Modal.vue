<script setup lang="ts">
import type { WeatherId } from '~/utils/weather'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { NIGHT_END_HOUR, NIGHT_START_HOUR, NIGHT_TYPES, WEATHER_ICONS, WEATHER_TYPES, weatherRemainingMs } from '~/utils/weather'

const { t } = useI18n()
const weather = useWeatherStore()
const ids = Object.keys(WEATHER_TYPES) as WeatherId[]
const minutes = computed(() => Math.ceil(weatherRemainingMs(weather.now) / 60_000))
const remaining = computed(() => minutes.value >= 60
  ? t('components.weather.Modal.inHours', {
      h: Math.floor(minutes.value / 60),
      min: String(minutes.value % 60).padStart(2, '0'),
    })
  : t('components.weather.Modal.inMinutes', { min: minutes.value }))
</script>

<template>
  <UiModal v-model="weather.detailsOpen" size="sm" :title="t('components.weather.Modal.title')">
    <div class="flex flex-col gap-3 text-sm">
      <p>{{ t('components.weather.Modal.rule') }}</p>
      <ul class="flex flex-col gap-1">
        <li v-for="id in ids" :key="id" class="wm-row" :class="{ 'is-now': id === weather.id }">
          <span class="h-5 w-5 flex-none" :class="WEATHER_ICONS[id]" aria-hidden="true" />
          <span class="wm-name">{{ t(`components.weather.Chip.${id}`) }}</span>
          <span class="wm-types">
            <ShlagemonType v-for="type in WEATHER_TYPES[id]" :key="type" :value="shlagemonTypes[type]" />
            <span v-if="!WEATHER_TYPES[id].length" class="opacity-60">{{ t('components.weather.Modal.none') }}</span>
          </span>
        </li>
        <li class="wm-row" :class="{ 'is-now': weather.night }">
          <span class="i-carbon-moon h-5 w-5 flex-none" aria-hidden="true" />
          <span class="wm-name">{{ t('components.weather.Chip.night') }}</span>
          <span class="wm-types">
            <ShlagemonType v-for="type in NIGHT_TYPES" :key="type" :value="shlagemonTypes[type]" />
          </span>
        </li>
      </ul>
      <p class="opacity-70">
        {{ remaining }} {{ t('components.weather.Modal.nightHours', { from: NIGHT_START_HOUR, to: NIGHT_END_HOUR }) }}
      </p>
    </div>
  </UiModal>
</template>

<style scoped>
.wm-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 4px 8px;
  border: 1.5px solid transparent;
  border-radius: 10px;
}
.wm-row.is-now {
  border-color: rgb(var(--brand-solid));
  background: rgb(var(--brand-solid) / 0.12);
}
.wm-name {
  flex: 1;
  font-weight: 700;
}
.wm-types {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
}
</style>
