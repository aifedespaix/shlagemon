<script setup lang="ts">
import type { BreedingJob } from '~/stores/breeding'
import type { DexShlagemon } from '~/type/shlagemon'
import { eggColorClass } from '~/constants/egg'
import { formatCountdown } from '~/utils/egg'

/** Un élevage en cours ou terminé : parent, progression, heure de fin, récupération. */
const props = defineProps<{
  job: BreedingJob
  /** Parent confié, s'il est toujours dans le Shlagédex. */
  mon: DexShlagemon | null
  /** Progression entre 0 et 1. */
  progress: number
  /** Secondes restantes. */
  seconds: number
  /** Heure de fin, déjà formatée. */
  clock: string
}>()

const emit = defineEmits<{ (e: 'collect'): void }>()
const { t } = useI18n()
const ready = computed(() => props.job.status === 'completed')
const shown = computed(() => ready.value ? 1 : props.progress)
const name = computed(() => props.mon
  ? t(props.mon.base.name) as string
  : '')
const typeLabel = computed(() => props.mon
  ? t(props.mon.base.types[0].name) as string
  : props.job.type)
</script>

<template>
  <li
    class="flex items-center gap-3 border rounded-xl p-2 transition-colors"
    :class="ready
      ? 'border-brand-600 bg-brand-50 dark:border-brand-500 dark:bg-brand-900/30'
      : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800'"
  >
    <span class="h-12 w-12 flex shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-900" aria-hidden="true">
      <ShlagemonImage v-if="mon" :id="mon.base.id" :alt="name" :shiny="mon.isShiny" :ultra="mon.isUltra" class="h-10 w-10 object-contain" />
      <span v-else class="i-game-icons:cosmic-egg h-7 w-7" :class="eggColorClass(job.type)" />
    </span>
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-1.5">
        <span class="truncate text-sm font-semibold">{{ name }}</span>
        <span class="shrink-0 text-xs font-medium" :class="eggColorClass(job.type)">{{ typeLabel }}</span>
      </div>
      <div
        class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
        role="progressbar"
        :aria-label="t('components.breeding.JobRow.progress')"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(shown * 100)"
      >
        <div class="h-full rounded-full bg-brand-600 transition-[width] duration-1000 ease-linear dark:bg-brand-400" :style="{ width: `${shown * 100}%` }" />
      </div>
      <div class="mt-1 flex flex-wrap gap-x-2 text-xs text-gray-600 dark:text-gray-300">
        <span v-if="ready" class="text-brand-ink font-semibold">{{ t('components.breeding.JobRow.ready') }}</span>
        <template v-else>
          <span class="tabular-nums">{{ t('components.breeding.JobRow.remaining', { time: formatCountdown(seconds) }) }}</span>
          <span>{{ t('components.breeding.JobRow.endsAt', { time: clock }) }}</span>
        </template>
        <span>{{ t('components.breeding.JobRow.rarity', { value: job.rarity }) }}</span>
      </div>
    </div>
    <UiButton
      v-if="ready"
      variant="plain"
      tone="brand"
      size="md"
      native-type="button"
      :aria-label="t('components.breeding.JobRow.collectLabel', { name })"
      @click="emit('collect')"
    >
      {{ t('components.breeding.JobRow.collect') }}
    </UiButton>
  </li>
</template>
