<script setup lang="ts">
import type { AutoPotionStat } from '~/stores/autoPotion'
import { potionTiersFor } from '~/stores/autoPotion'
import { formatDuration } from '~/utils/formatDuration'

/**
 * Une ligne par stat : effet en cours (palier, compte à rebours), stock du
 * palier reconduit et segment Off / +10 / +25 / +50. Un segment est exclusif :
 * un seul palier par stat.
 */
const props = defineProps<{ stat: AutoPotionStat, now: number }>()

const { t } = useI18n()
const auto = useAutoPotionStore()

const tiers = computed(() => potionTiersFor(props.stat))
const effect = computed(() => auto.effectOf(props.stat))
const armed = computed(() => auto.tiers[props.stat])
const remaining = computed(() => effect.value
  ? formatDuration(effect.value.expiresAt - props.now)
  : '')
const progress = computed(() => {
  if (!effect.value)
    return 0
  return Math.max(0, Math.min(100, ((effect.value.expiresAt - props.now) / 600000) * 100))
})
// Stock du palier surveillé : celui d'Auto, sinon celui de l'effet en cours.
const watched = computed(() => armed.value ?? effect.value?.percent ?? null)
const stock = computed(() => {
  const item = watched.value === null
    ? undefined
    : auto.itemFor(props.stat, watched.value)
  return item
    ? auto.stockOf(item)
    : null
})
const stockClass = computed(() => {
  if (stock.value === 0)
    return 'text-red-600 font-semibold dark:text-red-400'
  if (stock.value === 1)
    return 'text-amber-600 font-semibold dark:text-amber-400'
  return ''
})
const iconItem = computed(() => tiers.value.find(x => x.percent === watched.value)?.item ?? tiers.value[0]?.item)

const colorClass: Record<AutoPotionStat, string> = {
  attack: 'text-red-500 dark:text-red-400',
  defense: 'text-blue-500 dark:text-blue-400',
  xp: 'text-green-500 dark:text-green-400',
  vitality: 'text-violet-500 dark:text-violet-400',
  capture: 'text-teal-500 dark:text-teal-400',
}

function canPick(percent: number) {
  if (armed.value === percent)
    return true
  const item = auto.itemFor(props.stat, percent)
  return !!item && auto.stockOf(item) > 0
}
</script>

<template>
  <div class="flex flex-col gap-2 border-b border-gray-200 py-3 last:border-b-0 dark:border-white/10">
    <div class="flex items-center gap-3">
      <div
        class="h-9 w-9 flex shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-white/10"
        :class="colorClass[props.stat]"
        aria-hidden="true"
      >
        <div class="h-6 w-6" :class="[iconItem?.icon, iconItem?.iconClass]" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-baseline gap-x-2">
          <span class="text-sm font-semibold">{{ t(`components.boost.Row.stat.${props.stat}`) }}</span>
          <span v-if="effect" class="text-xs text-gray-500 dark:text-gray-400">+{{ effect.percent }} %</span>
          <span v-else class="text-xs text-gray-500 dark:text-gray-400">{{ t('components.boost.Row.inactive') }}</span>
          <span v-if="armed !== null" class="text-[10px] text-brand-ink font-bold tracking-wide">↻ {{ t('components.boost.Row.auto') }}</span>
        </div>
        <div class="mt-0.5 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <template v-if="effect">
            <span class="h-1 w-16 overflow-hidden rounded bg-gray-200 dark:bg-white/10" aria-hidden="true">
              <span class="block h-full bg-current" :class="colorClass[props.stat]" :style="{ width: `${progress}%` }" />
            </span>
            <span class="font-mono">{{ remaining }}</span>
          </template>
          <span v-if="stock !== null" :class="stockClass">
            <template v-if="stock === 0">{{ t('components.boost.Row.stockEmpty') }}</template>
            <template v-else-if="stock === 1">{{ t('components.boost.Row.stockLast') }}</template>
            <template v-else>{{ t('components.boost.Row.stock', { n: stock }) }}</template>
          </span>
        </div>
      </div>
    </div>
    <div
      class="inline-flex self-start overflow-hidden border border-gray-200 rounded-lg dark:border-white/15"
      role="group"
      :aria-label="t('components.boost.Row.groupLabel', { stat: t(`components.boost.Row.stat.${props.stat}`) })"
    >
      <button
        type="button"
        class="seg"
        :class="armed === null ? 'seg-on' : ''"
        :aria-pressed="armed === null"
        @click="auto.setTier(props.stat, null)"
      >
        {{ t('components.boost.Row.off') }}
      </button>
      <button
        v-for="tier in tiers"
        :key="tier.percent"
        type="button"
        class="seg"
        :class="armed === tier.percent ? 'seg-on' : ''"
        :aria-pressed="armed === tier.percent"
        :disabled="!canPick(tier.percent)"
        @click="auto.setTier(props.stat, tier.percent)"
      >
        +{{ tier.percent }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.seg {
  min-width: 44px;
  min-height: 36px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 600;
  color: rgb(107 114 128);
  border-right: 1px solid rgb(0 0 0 / 0.08);
  transition:
    background-color 0.15s,
    color 0.15s;
}
.seg:last-child {
  border-right: 0;
}
.seg:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.seg-on {
  background: rgb(var(--brand-solid));
  color: #fff;
}
</style>
