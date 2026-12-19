<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { formatRemaining } from '~/utils/fatigue'

/**
 * Barre de fatigue plate d'un Shlagémon : pourcentage, ou temps restant
 * d'épuisement. Masquée quand il est reposé, sauf si `always`.
 */
const props = defineProps<{
  mon: DexShlagemon
  /** Montre la barre même à zéro. */
  always?: boolean
  /** Texte court (« 48 % » ou temps restant), pour les petits emplacements. */
  compact?: boolean
}>()

const fatigue = useFatigueStore()
const { t } = useI18n()

const level = computed(() => fatigue.levelOf(props.mon))
const exhausted = computed(() => fatigue.exhausted(props.mon))
const percent = computed(() => Math.round(level.value))
const visible = computed(() => props.always || level.value >= 1 || !!props.mon.resting)
const tone = computed(() => exhausted.value
  ? 'bg-red-600'
  : level.value >= 60
    ? 'bg-amber-500'
    : 'bg-emerald-600')
const text = computed(() => {
  const time = formatRemaining(fatigue.remainingMs(props.mon))
  if (props.compact) {
    return exhausted.value
      ? time
      : `${percent.value} %`
  }
  if (exhausted.value) {
    return props.mon.resting
      ? t('components.shlagemon.FatigueBar.restingExhausted', { time })
      : t('components.shlagemon.FatigueBar.exhausted', { time })
  }
  if (props.mon.resting)
    return t('components.shlagemon.FatigueBar.resting', { n: percent.value })
  return t('components.shlagemon.FatigueBar.level', { n: percent.value })
})
</script>

<template>
  <div v-if="visible" class="min-w-0 flex flex-col gap-0.5 text-xs">
    <div class="flex items-center justify-between gap-2">
      <span class="flex items-center gap-1 truncate" :class="exhausted ? 'text-red-700 font-semibold dark:text-red-400' : ''">
        <span :class="exhausted ? 'i-mdi:sleep-off' : 'i-mdi:sleep'" aria-hidden="true" />
        {{ text }}
      </span>
    </div>
    <div
      class="h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
      role="progressbar"
      :aria-label="t('components.shlagemon.FatigueBar.label')"
      :aria-valuenow="percent"
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div class="h-full" :class="tone" :style="{ width: `${percent}%` }" />
    </div>
  </div>
</template>
