<script setup lang="ts">
import { shlagemonTypes } from '~/data/shlagemons-type'
import { fachHourRemainingMs, fachHourType } from '~/utils/fachHour'

/**
 * Slim informational band at the top of the wild fight scene: how far the zone
 * is completed (captured species) and how many Shlagemon were defeated there.
 * It is not navigation, so it stays out of the zone stepper; a tap opens the
 * zone's Shlagemon list for the details.
 */
const { t } = useI18n()
const { fmt } = useNumberFormat()
const zone = useZoneStore()
const dex = useShlagedexStore()
const progress = useZoneProgressStore()
const modal = useZoneMonsModalStore()
const anomaly = useAnomalyStore()
/** Fach'Hour : le type change chaque heure (voir utils/fachHour.ts). */
const now = ref(Date.now())
useIntervalFn(() => (now.value = Date.now()), 30_000)
const fachType = computed(() => fachHourType(now.value))
const fachMinutes = computed(() => Math.ceil(fachHourRemainingMs(now.value) / 60_000))

const total = computed(() => zone.current.shlagemons?.length ?? 0)
const captured = computed(() => (zone.current.shlagemons ?? []).filter(base => dex.shlagemons.some(m => m.base.id === base.id)).length)
const complete = computed(() => captured.value >= total.value)
const wins = computed(() => progress.getWins(zone.current.id))
const label = computed(() => `${t('components.zone.InfoBand.captured', { n: captured.value, max: total.value })}. ${t('components.zone.InfoBand.wins', {
  n: fmt(wins.value),
})}`)
</script>

<template>
  <div class="zone-band">
    <button
      v-tooltip="t('components.zone.InfoBand.details')"
      type="button"
      class="zone-info"
      :aria-label="`${label}. ${t('components.zone.InfoBand.details')}`"
      @click="modal.open()"
    >
      <span v-if="total" class="zi-item" :class="{ 'is-done': complete }">
        <BallIcon class="h-4 w-4" :class="{ 'opacity-50': !complete }" />
        <span class="tabular-nums">{{ captured }}/{{ total }}</span>
        <span class="zi-label">{{ t('components.zone.InfoBand.capturedLabel') }}</span>
        <span v-if="complete" class="i-carbon-checkmark-filled text-green-600" aria-hidden="true" />
      </span>
      <span class="zi-item">
        <span class="i-carbon-trophy sc-crown" aria-hidden="true" />
        <span class="tabular-nums"><UiNum :value="wins" /></span>
        <span class="zi-label">{{ t('components.zone.InfoBand.winsLabel') }}</span>
      </span>
      <span v-if="anomaly.active" class="zi-item fach" :title="t('components.zone.InfoBand.fachTitle')">
        <span class="i-carbon-fire" aria-hidden="true" />
        <span>{{ t(shlagemonTypes[fachType].name) }}</span>
        <span class="zi-label fach-name">{{ t('components.zone.InfoBand.fach') }}</span>
        <span class="zi-label tabular-nums">{{ t('components.zone.InfoBand.fachMin', { n: fachMinutes }) }}</span>
      </span>
    </button>
    <WeatherChip />
  </div>
</template>

<style scoped>
.zone-band {
  display: flex;
  gap: 4px;
  margin: 6px 6px 0;
}
.zone-info {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  height: 26px;
  padding: 0 8px;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 700;
  color: var(--sc-fg);
  background: var(--sc-glass);
  backdrop-filter: blur(8px);
  box-shadow: var(--sc-shadow);
  -webkit-tap-highlight-color: transparent;
}
.zone-header + .zone-band {
  margin-top: 4px;
}
.zi-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.zi-label {
  font-weight: 600;
  opacity: 0.7;
}
.sc-crown {
  color: var(--sc-crown);
}
@media (hover: hover) {
  .zone-info:hover {
    filter: brightness(1.06);
  }
}
.zone-info:focus-visible {
  outline: 3px solid var(--sc-focus);
}
.fach {
  color: #c04dff;
  white-space: nowrap;
}
@media (max-width: 480px) {
  .fach-name {
    display: none;
  }
}
</style>
