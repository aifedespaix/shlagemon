<script setup lang="ts">
import type { AutoPotionStat } from '~/stores/autoPotion'
import { potionTiersFor } from '~/stores/autoPotion'
import { formatDuration } from '~/utils/formatDuration'

/**
 * Une stat : en-tête (nom, effet en cours + compte à rebours) et 4 boutons
 * plats Off / +10 / +25 / +50 qui affichent le stock de chaque palier. Un
 * palier sans stock reste choisissable (pointillés, « Aucune ») : il attend du stock.
 */
const props = defineProps<{ stat: AutoPotionStat, now: number }>()

const { t } = useI18n()
const { fmt } = useNumberFormat()
const auto = useAutoPotionStore()

const tiers = computed(() => potionTiersFor(props.stat))
const effect = computed(() => auto.effectOf(props.stat))
const armed = computed(() => auto.tiers[props.stat])
const remaining = computed(() => effect.value
  ? formatDuration(effect.value.expiresAt - props.now)
  : '')
const waiting = computed(() => auto.isWaiting(props.stat))
/** En attente alors qu'il reste du stock : tout est gardé pour l'abbé. */
const kept = computed(() => {
  const item = armed.value === null
    ? undefined
    : auto.itemFor(props.stat, armed.value)
  return !!item && auto.stockOf(item) > 0
})
const progress = computed(() => {
  if (!effect.value)
    return 0
  return Math.max(0, Math.min(100, ((effect.value.expiresAt - props.now) / 600000) * 100))
})
const options = computed(() => tiers.value.map((tier) => {
  const stock = auto.stockOf(tier.item)
  return {
    percent: tier.percent,
    stock,
    on: armed.value === tier.percent,
    running: effect.value?.percent === tier.percent,
    empty: stock <= 0,
  }
}))

const colorClass: Record<AutoPotionStat, string> = {
  attack: 'text-red-500 dark:text-red-400',
  defense: 'text-blue-500 dark:text-blue-400',
  xp: 'text-green-500 dark:text-green-400',
  vitality: 'text-violet-500 dark:text-violet-400',
  capture: 'text-teal-500 dark:text-teal-400',
}
/** L'icône suit le palier choisi, sinon celui qui fait effet, sinon le plus faible. */
const iconItem = computed(() => {
  const percent = armed.value ?? effect.value?.percent
  return (tiers.value.find(x => x.percent === percent) ?? tiers.value[0])?.item
})
</script>

<template>
  <div class="border-b border-gray-200 py-2 last:border-b-0 dark:border-white/10">
    <div class="mb-1.5 flex items-center gap-2 px-1">
      <span
        class="h-5 w-5 shrink-0"
        :class="[iconItem?.icon, iconItem?.iconClass, colorClass[props.stat]]"
        aria-hidden="true"
      />
      <span class="text-sm font-semibold">{{ t(`components.boost.Row.stat.${props.stat}`) }}</span>
      <span class="min-w-0 flex flex-1 items-center justify-end gap-2 text-xs text-gray-500 dark:text-gray-400">
        <template v-if="effect">
          <span class="h-1 w-10 overflow-hidden rounded bg-gray-200 dark:bg-white/10" aria-hidden="true">
            <span class="block h-full bg-current" :class="colorClass[props.stat]" :style="{ width: `${progress}%` }" />
          </span>
          <span class="font-mono">+{{ effect.percent }}&nbsp;% · {{ remaining }}</span>
        </template>
        <span v-else-if="!waiting">{{ t('components.boost.Row.inactive') }}</span>
        <span v-if="waiting" class="seg-warn font-semibold">{{ t(kept ? 'components.boost.Row.kept' : 'components.boost.Row.waiting', { percent: armed }) }}</span>
      </span>
    </div>
    <div
      class="grid grid-cols-4 gap-1"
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
        <span class="seg-main">{{ t('components.boost.Row.off') }}</span>
        <span class="seg-sub">{{ t('components.boost.Row.manual') }}</span>
      </button>
      <button
        v-for="o in options"
        :key="o.percent"
        type="button"
        class="seg"
        :class="[o.on ? 'seg-on' : '', o.running && !o.on ? 'seg-running' : '', o.empty ? 'seg-empty' : '']"
        :aria-pressed="o.on"
        @click="auto.setTier(props.stat, o.percent)"
      >
        <span class="seg-main">+{{ o.percent }}&nbsp;%</span>
        <span class="seg-sub" :class="o.stock === 1 && !o.on ? 'seg-warn' : ''">
          {{ o.stock > 0 ? `×${fmt(o.stock)}` : t('components.boost.Row.none') }}
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.seg {
  display: flex;
  min-height: 44px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 1px solid rgb(0 0 0 / 0.12);
  border-radius: 8px;
  line-height: 1.15;
  color: inherit;
  transition:
    background-color 0.15s,
    border-color 0.15s;
}
.dark .seg {
  border-color: rgb(255 255 255 / 0.15);
}
.seg-main {
  font-size: 14px;
  font-weight: 700;
}
.seg-sub {
  font-size: 11px;
  opacity: 0.7;
}
.seg-warn {
  color: rgb(217 119 6);
  opacity: 1;
  font-weight: 600;
}
.seg-running {
  border-color: rgb(var(--brand-solid));
}
.seg-empty {
  border-style: dashed;
}
.seg-empty:not(.seg-on) {
  opacity: 0.6;
}
.seg-on {
  background: rgb(var(--brand-solid));
  border-color: rgb(var(--brand-solid));
  color: #fff;
}
.seg-on .seg-sub {
  opacity: 0.9;
}
</style>
