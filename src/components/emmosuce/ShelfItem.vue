<script setup lang="ts">
import type { Item } from '~/type/item'
import type { ShelfSlot } from '~/utils/emmosuce'

/** Un rayon : l'objet, sa pastille de remise orange, le prix, acheter 1 ou tout. */
const props = defineProps<{
  shelfSlot: ShelfSlot
  item?: Item
  remaining: number
  affordOne: boolean
  affordAll: boolean
}>()
const emit = defineEmits<{ (e: 'buy', qty: number): void }>()
const { t } = useI18n()

const locked = computed(() => props.shelfSlot.lockedUntil !== null)
const out = computed(() => props.remaining < 1)
const RARITY_CLS = [
  'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100',
  'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-100',
  'bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-100',
  'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100',
]
</script>

<template>
  <li
    class="item flex flex-col gap-2 border rounded-2xl p-2.5"
    :class="locked ? 'locked border-dashed border-gray-300 text-gray-500 dark:border-gray-600 dark:text-gray-400' : out ? 'border-gray-200 bg-white opacity-55 dark:border-gray-700 dark:bg-gray-800' : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800'"
  >
    <template v-if="locked">
      <span class="i-mdi:lock h-6 w-6" aria-hidden="true" />
      <b class="text-gray-900 dark:text-gray-100">{{ t('components.panel.Emmosuce.shelf.rack', { n: shelfSlot.index + 1 }) }}</b>
      <span class="text-xs">{{ t('components.panel.Emmosuce.shelf.opensAt', { name: t(`components.panel.Emmosuce.level.${shelfSlot.lockedUntil}`) }) }}</span>
    </template>
    <template v-else-if="item">
      <div class="flex items-start justify-between gap-2">
        <span class="icon-box"><EmmosuceItemIcon :item="item" /></span>
        <span class="sticker" role="img" :aria-label="t('components.panel.Emmosuce.shelf.discountAria', { n: shelfSlot.discount })">
          <b>−{{ shelfSlot.discount }}%</b>
        </span>
      </div>
      <div class="min-w-0">
        <div class="text-sm font-bold leading-tight">
          {{ t(item.name) }}
        </div>
        <span class="mt-1 inline-block rounded-md px-1.5 py-0.5 text-xs font-bold" :class="RARITY_CLS[shelfSlot.rarity]">{{ t(`components.panel.Emmosuce.rarity.${shelfSlot.rarity}`) }}</span>
      </div>
      <div class="flex flex-wrap items-baseline gap-x-2 text-sm font-bold" :class="!out && !affordOne ? 'text-red-700 dark:text-red-400' : ''">
        <UiCurrencyAmount :amount="shelfSlot.price" :currency="item.currency ?? 'shlagidolar'" compact />
        <s class="text-xs text-gray-500 font-normal"><UiCurrencyAmount :amount="item.price ?? 0" :currency="item.currency ?? 'shlagidolar'" compact no-tooltip /></s>
      </div>
      <div class="text-xs text-gray-500 dark:text-gray-400">
        {{ out ? t('components.panel.Emmosuce.shelf.soldOut') : t('components.panel.Emmosuce.shelf.left', { n: remaining }) }}
      </div>
      <div class="mt-auto flex flex-wrap gap-1.5">
        <UiButton size="sm" variant="plain" class="flex-1" :disabled="out || !affordOne" @click="emit('buy', 1)">
          {{ out ? t('components.panel.Emmosuce.shelf.soldOut') : affordOne ? t('components.panel.Emmosuce.shelf.buy') : t('components.panel.Emmosuce.shelf.tooExpensive') }}
        </UiButton>
        <UiButton v-if="remaining > 1 && affordAll" size="sm" variant="outline" tone="neutral" @click="emit('buy', remaining)">
          {{ t('components.panel.Emmosuce.shelf.all', { n: remaining }) }}
        </UiButton>
      </div>
    </template>
  </li>
</template>

<style scoped>
.item {
  min-width: 0;
  list-style: none;
}
.item.locked {
  align-items: center;
  justify-content: center;
  text-align: center;
  min-height: 11rem;
  background: transparent;
}
.icon-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 0.75rem;
  background: rgb(148 163 184 / 0.16);
}
.icon-box :deep(span) {
  width: 2.5rem;
  height: 2.5rem;
}
.sticker {
  width: 3.5rem;
  height: 3.5rem;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #ff6a1a;
  color: #1a0d00;
  box-shadow: 0 0 0 2px #fff inset;
  transform: rotate(-8deg);
  font-size: 0.85rem;
  letter-spacing: -0.02em;
}
</style>
