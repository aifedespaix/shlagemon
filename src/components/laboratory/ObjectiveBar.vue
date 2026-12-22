<script setup lang="ts">
/** « Ouvrir le laboratoire : 152 / 164 »: the goal and its progress, one tap to the missing list. */
const { t } = useI18n()
const { owned, total } = useLabObjective()
const modal = useDexMissingModalStore()
</script>

<template>
  <button
    type="button"
    class="w-full flex items-center gap-2 border border-brand-500/40 rounded-lg bg-brand-500/10 px-2 py-1.5 text-left text-xs transition-colors hover:bg-brand-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
    data-test="lab-objective"
    @click="modal.open()"
  >
    <span class="i-carbon:chemistry shrink-0 text-base" aria-hidden="true" />
    <span class="min-w-0 flex flex-1 flex-col gap-1">
      <span class="flex items-center justify-between gap-2">
        <span class="truncate font-bold">{{ t('components.laboratory.ObjectiveBar.title') }}</span>
        <span class="shrink-0 font-bold tabular-nums">{{ owned }} / {{ total }}</span>
      </span>
      <span
        class="h-1.5 w-full overflow-hidden rounded-full bg-gray-500/25"
        role="progressbar"
        :aria-label="t('components.laboratory.ObjectiveBar.title')"
        :aria-valuenow="owned"
        aria-valuemin="0"
        :aria-valuemax="total"
      >
        <span class="block h-full rounded-full bg-brand-500" :style="{ width: `${(owned / total) * 100}%` }" />
      </span>
    </span>
    <span class="i-carbon:chevron-right shrink-0 opacity-60" aria-hidden="true" />
  </button>
</template>
