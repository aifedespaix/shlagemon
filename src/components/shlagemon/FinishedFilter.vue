<script setup lang="ts">
/**
 * Dossiers du Shlagédex, comme une boîte mail : En cours (défaut), Terminés
 * (la boîte d'archives) ou Tout. Le « ⋯ » ouvre la gestion (règles, remise en masse).
 */
const { t } = useI18n()
const filter = useDexFilterStore()
const dex = useShlagedexStore()
const finished = useDexFinishedStore()

const doneCount = computed(() => finished.finished.length)
const options = computed(() => [
  {
    value: 'open' as const,
    label: t('components.shlagemon.FinishedFilter.open'),
    count: dex.shlagemons.length - doneCount.value,
  },
  {
    value: 'done' as const,
    label: t('components.shlagemon.FinishedFilter.done'),
    count: doneCount.value,
  },
  {
    value: 'fav' as const,
    label: t('components.shlagemon.FinishedFilter.fav'),
    count: finished.favorites.length,
  },
  {
    value: 'all' as const,
    label: t('components.shlagemon.FinishedFilter.all'),
    count: dex.shlagemons.length,
  },
])
</script>

<template>
  <div class="flex items-center gap-1.5 pb-1">
    <div
      class="h-9 min-w-0 flex flex-1 overflow-hidden border border-gray-300 rounded-lg bg-white dark:border-gray-700 dark:bg-gray-900"
      role="radiogroup"
      :aria-label="t('components.shlagemon.FinishedFilter.label')"
    >
      <button
        v-for="o in options"
        :key="o.value"
        type="button"
        role="radio"
        :aria-checked="filter.status === o.value"
        class="min-w-0 flex flex-1 items-center justify-center gap-1 border-r border-gray-300 text-xs font-semibold transition-colors last:border-r-0 dark:border-gray-700"
        :class="filter.status === o.value ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'"
        @click="filter.status = o.value"
      >
        <span v-if="o.value === 'done'" class="i-carbon:checkmark-filled shrink-0" aria-hidden="true" />
        <span v-else-if="o.value === 'fav'" class="i-carbon:star-filled shrink-0 text-amber-500" aria-hidden="true" />
        <span class="truncate">{{ o.label }}</span>
        <span class="tabular-nums opacity-70">{{ o.count }}</span>
        <span
          v-if="o.value === 'done' && finished.stale.length"
          class="h-1.5 w-1.5 rounded-full bg-amber-500"
          :aria-label="t('components.shlagemon.FinishedFilter.attention')"
        />
      </button>
    </div>
    <button
      v-tooltip="t('components.shlagemon.FinishedFilter.manage')"
      type="button"
      class="relative h-9 w-9 flex shrink-0 items-center justify-center border border-gray-300 rounded-lg bg-white text-lg text-gray-700 dark:border-gray-700 dark:bg-gray-900 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800"
      :aria-label="t('components.shlagemon.FinishedFilter.manage')"
      @click="finished.open()"
    >
      <span class="i-carbon:overflow-menu-horizontal" aria-hidden="true" />
      <span
        v-if="finished.suggestions.length && !finished.snoozed"
        class="absolute right-1 top-1 h-2 w-2 rounded-full bg-brand-500"
        aria-hidden="true"
      />
    </button>
  </div>
</template>
