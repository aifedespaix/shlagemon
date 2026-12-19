<script setup lang="ts">
import { fachRepel } from '~/data/items/fachRepel'
import { REPEL_DURATION_MS } from '~/utils/ambush'
import { formatDuration } from '~/utils/formatDuration'

/**
 * Ligne « Répulsif Fâchiste » des potions actives : temps restant, stock, et
 * interrupteur de renouvellement automatique. N'est montrée qu'une fois le
 * répulsif découvert (voir stores/ambush.ts), pour ne rien spoiler avant.
 */
const props = defineProps<{ now: number }>()

const { t } = useI18n()
const ambush = useAmbushStore()

const remaining = computed(() => ambush.remainingMs(props.now))
const progress = computed(() => Math.min(100, remaining.value / REPEL_DURATION_MS * 100))
const waiting = computed(() => ambush.auto && ambush.stock <= 0 && remaining.value <= 0)
</script>

<template>
  <div class="border-b border-gray-200 py-2 last:border-b-0 dark:border-white/10">
    <div class="mb-1.5 flex items-center gap-2 px-1">
      <ItemVisual :item="fachRepel" class="h-5 w-5 shrink-0" />
      <span class="text-sm font-semibold">{{ t('components.boost.RepelRow.title') }}</span>
      <span class="min-w-0 flex flex-1 items-center justify-end gap-2 text-xs text-gray-500 dark:text-gray-400">
        <template v-if="remaining > 0">
          <span class="h-1 w-10 overflow-hidden rounded bg-gray-200 dark:bg-white/10" aria-hidden="true">
            <span class="block h-full bg-fuchsia-500" :style="{ width: `${progress}%` }" />
          </span>
          <span class="font-mono">{{ formatDuration(remaining) }}</span>
        </template>
        <span v-else-if="waiting" class="text-amber-600 font-semibold dark:text-amber-400">{{ t('components.boost.RepelRow.empty') }}</span>
        <span v-else>{{ t('components.boost.RepelRow.inactive') }}</span>
        <span>{{ t('components.boost.RepelRow.stock', { n: ambush.stock }) }}</span>
      </span>
    </div>
    <div class="grid grid-cols-2 gap-1" role="group" :aria-label="t('components.boost.RepelRow.title')">
      <button
        type="button"
        class="min-h-11 border rounded-lg px-1 text-xs font-bold transition-colors"
        :class="!ambush.auto ? 'border-[rgb(var(--brand-solid))] bg-[rgb(var(--brand-solid))] text-white' : 'border-black/12 dark:border-white/15'"
        :aria-pressed="!ambush.auto"
        @click="ambush.setAuto(false)"
      >
        {{ t('components.boost.RepelRow.off') }}
      </button>
      <button
        type="button"
        class="min-h-11 border rounded-lg px-1 text-xs font-bold transition-colors"
        :class="ambush.auto ? 'border-[rgb(var(--brand-solid))] bg-[rgb(var(--brand-solid))] text-white' : 'border-black/12 dark:border-white/15'"
        :aria-pressed="ambush.auto"
        @click="ambush.setAuto(true)"
      >
        {{ t('components.boost.RepelRow.auto') }}
      </button>
    </div>
  </div>
</template>
