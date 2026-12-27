<script setup lang="ts">
import type { DojoTrainingJob } from '~/stores/dojo'
import type { DexShlagemon } from '~/type/shlagemon'
import { formatCountdown } from '~/utils/egg'

/** Un entraînement en cours ou terminé : Shlagémon, rareté avant → après, progression, récupération. */
const props = defineProps<{
  job: DojoTrainingJob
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
    </span>
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-1.5">
        <span class="truncate text-sm font-semibold">{{ name }}</span>
        <span v-if="job.points" class="shrink-0 text-xs text-gray-600 font-bold tabular-nums dark:text-gray-300">
          {{ job.fromRarity }}
          <span class="i-carbon-arrow-right inline-block align-middle" aria-hidden="true" />
          {{ job.targetRarity }}
        </span>
      </div>
      <div
        class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
        role="progressbar"
        :aria-label="t('components.dojo.JobRow.progress')"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(shown * 100)"
      >
        <div class="h-full rounded-full bg-brand-600 transition-[width] duration-1000 ease-linear dark:bg-brand-400" :style="{ width: `${shown * 100}%` }" />
      </div>
      <div class="mt-1 flex flex-wrap gap-x-2 text-xs text-gray-600 dark:text-gray-300">
        <span v-if="ready" class="text-brand-ink font-semibold">{{ t('components.dojo.JobRow.ready') }}</span>
        <template v-else>
          <span class="tabular-nums">{{ t('components.dojo.JobRow.remaining', { time: formatCountdown(seconds) }) }}</span>
          <span>{{ t('components.dojo.JobRow.endsAt', { time: clock }) }}</span>
        </template>
        <span v-if="job.points">{{ t('components.dojo.JobRow.points', { n: job.points }, job.points) }}</span>
        <span v-else-if="job.gene" class="text-brand-ink font-semibold">{{ t(`components.shlagemon.Detail.${job.gene}`) }} +1 %</span>
        <span v-else>{{ t('components.panel.Dojo.sparring.title') }}</span>
      </div>
    </div>
    <UiButton
      v-if="ready"
      variant="plain"
      tone="brand"
      size="md"
      native-type="button"
      :aria-label="t('components.dojo.JobRow.collectLabel', { name })"
      @click="emit('collect')"
    >
      {{ t('components.dojo.JobRow.collect') }}
    </UiButton>
  </li>
</template>
