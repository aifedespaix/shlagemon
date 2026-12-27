<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { GeneStat } from '~/utils/genes'
import { GENE_SPREAD, GENE_STATS } from '~/utils/genes'

/**
 * Choix de la retouche : la stat qui gagne 1 %, ou une séance pour la forme
 * (`null`) qui ne change rien mais compte pour les missions.
 */
const props = defineProps<{ mon: DexShlagemon }>()
const choice = defineModel<GeneStat | null>({ required: true })
const { t } = useI18n()

const LABELS: Record<GeneStat, string> = {
  hp: 'components.shlagemon.Detail.hp',
  attack: 'components.shlagemon.Detail.attack',
  defense: 'components.shlagemon.Detail.defense',
}

function percent(value: number): string {
  if (value > 0)
    return `+${value} %`
  return value < 0
    ? `−${-value} %`
    : '0 %'
}

const options = computed(() => GENE_STATS.map((key) => {
  const value = props.mon.genes?.[key] ?? 0
  return { key, value, full: value >= GENE_SPREAD }
}))
</script>

<template>
  <div class="flex flex-col gap-1.5" role="group" :aria-label="t('components.dojo.GenePicker.label')">
    <div class="grid grid-cols-3 gap-1.5">
      <button
        v-for="o in options"
        :key="o.key"
        type="button"
        class="min-h-16 flex flex-col items-center justify-center gap-0.5 border-2 rounded-xl px-1 py-1.5 transition-colors disabled:cursor-default focus-visible:outline-2 focus-visible:outline-brand-600"
        :class="choice === o.key
          ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-900/30'
          : 'border-gray-200 enabled:hover:border-brand-600 dark:border-gray-600'"
        :aria-pressed="choice === o.key"
        :disabled="o.full"
        @click="choice = o.key"
      >
        <span class="max-w-full truncate text-xs font-semibold">{{ t(LABELS[o.key]) }}</span>
        <span class="text-base font-bold tabular-nums">{{ percent(o.value) }}</span>
        <span v-if="o.full" class="text-xs text-gray-600 dark:text-gray-300">{{ t('components.dojo.GenePicker.full') }}</span>
        <span v-else class="text-xs text-brand-ink font-semibold tabular-nums">→ {{ percent(o.value + 1) }}</span>
      </button>
    </div>
    <button
      type="button"
      class="min-h-10 border-2 rounded-xl px-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-600"
      :class="choice === null
        ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-900/30'
        : 'border-gray-200 hover:border-brand-600 dark:border-gray-600'"
      :aria-pressed="choice === null"
      @click="choice = null"
    >
      {{ t('components.dojo.GenePicker.show') }}
    </button>
  </div>
</template>
