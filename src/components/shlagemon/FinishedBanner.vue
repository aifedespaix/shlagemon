<script setup lang="ts">
import { toast } from '~/modules/toast'

/** Propositions de rangement (règles) et remise en cours quand les objectifs changent. */
const { t } = useI18n()
const finished = useDexFinishedStore()
const filter = useDexFilterStore()

function acceptAll() {
  // La liste se recalcule dès le rangement : la figer avant, sinon on annonce 0.
  const mons = finished.suggestions
  finished.acceptSuggestions(mons)
  toast.success(t('components.shlagemon.FinishedBanner.done', mons.length), { category: 'shlagemon', level: 0, pop: true })
}
function reopenStale() {
  const n = finished.stale.length
  finished.reopen(finished.stale)
  toast.success(t('components.shlagemon.FinishedBanner.reopened', n), { category: 'shlagemon', level: 0, pop: true })
}
</script>

<template>
  <div v-if="filter.status !== 'done' && (finished.stale.length || (finished.suggestions.length && !finished.snoozed))" class="col-span-full flex flex-col gap-1">
    <div
      v-if="finished.stale.length"
      class="flex flex-wrap items-center gap-2 border border-amber-500 rounded-lg bg-amber-500/10 px-2.5 py-2 text-sm"
      role="status"
    >
      <span class="i-carbon:warning-alt shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <span class="min-w-0 flex-1">{{ t('components.shlagemon.FinishedBanner.stale', finished.stale.length) }}</span>
      <UiButton size="sm" variant="outline" @click="reopenStale">
        {{ t('components.shlagemon.FinishedBanner.reopen') }}
      </UiButton>
    </div>
    <div
      v-if="finished.suggestions.length && !finished.snoozed"
      class="flex flex-wrap items-center gap-2 border border-brand-500/60 rounded-lg bg-brand-500/10 px-2.5 py-2 text-sm"
      role="status"
    >
      <span class="i-carbon:checkmark-outline shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
      <span class="min-w-0 flex-1">{{ t('components.shlagemon.FinishedBanner.suggest', finished.suggestions.length) }}</span>
      <UiButton size="sm" variant="outline" @click="finished.open()">
        {{ t('components.shlagemon.FinishedBanner.review') }}
      </UiButton>
      <UiButton size="sm" type="primary" @click="acceptAll">
        {{ t('components.shlagemon.FinishedBanner.accept') }}
      </UiButton>
      <button type="button" class="text-xs text-gray-500 underline dark:text-gray-400" @click="finished.snoozed = true">
        {{ t('components.shlagemon.FinishedBanner.later') }}
      </button>
    </div>
  </div>
</template>
