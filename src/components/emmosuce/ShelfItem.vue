<script setup lang="ts">
import type { Item } from '~/type/item'
import type { ShelfSlot } from '~/utils/emmosuce'

/** Un rayon ouvert, en tuile compacte : objet, remise, prix, acheter 1 ou tout. */
const props = defineProps<{
  shelfSlot: ShelfSlot
  item?: Item
  remaining: number
  affordOne: boolean
  affordAll: boolean
}>()
const emit = defineEmits<{ (e: 'buy', qty: number): void }>()
const { t } = useI18n()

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
    v-if="item"
    class="item flex flex-col justify-between gap-1 border border-gray-200 rounded-2xl bg-white p-2 dark:border-gray-700 dark:bg-gray-800"
    :class="{ 'opacity-55': out }"
  >
    <div class="flex items-center justify-between gap-1">
      <span class="icon-box"><EmmosuceItemIcon :item="item" /></span>
      <span class="sticker" role="img" :aria-label="t('components.panel.Emmosuce.shelf.discountAria', { n: shelfSlot.discount })">−{{ shelfSlot.discount }}%</span>
    </div>
    <div class="min-w-0">
      <div class="line-clamp-2 text-xs font-bold leading-tight" md="text-sm">
        {{ t(item.name) }}
      </div>
      <span class="inline-block rounded-md px-1 text-[10px] font-bold" :class="RARITY_CLS[shelfSlot.rarity]">{{ t(`components.panel.Emmosuce.rarity.${shelfSlot.rarity}`) }}</span>
    </div>
    <div class="flex flex-wrap items-baseline gap-x-1.5 text-sm font-bold" :class="!out && !affordOne ? 'text-red-700 dark:text-red-400' : ''">
      <UiCurrencyAmount :amount="shelfSlot.price" :currency="item.currency ?? 'shlagidolar'" compact />
      <span class="text-[11px] text-gray-500 font-normal dark:text-gray-400">{{ out ? t('components.panel.Emmosuce.shelf.soldOut') : t('components.panel.Emmosuce.shelf.left', { n: remaining }) }}</span>
    </div>
    <div class="flex flex-wrap gap-1">
      <UiButton size="sm" variant="plain" class="flex-1" :disabled="out || !affordOne" @click="emit('buy', 1)">
        {{ out ? t('components.panel.Emmosuce.shelf.soldOut') : affordOne ? t('components.panel.Emmosuce.shelf.buy') : t('components.panel.Emmosuce.shelf.tooExpensive') }}
      </UiButton>
      <UiButton v-if="remaining > 1 && affordAll" size="sm" variant="outline" tone="neutral" @click="emit('buy', remaining)">
        {{ t('components.panel.Emmosuce.shelf.all', { n: remaining }) }}
      </UiButton>
    </div>
  </li>
</template>

<style scoped>
.item {
  min-width: 0;
  list-style: none;
}
.icon-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 0.6rem;
  background: rgb(148 163 184 / 0.16);
}
.icon-box :deep(span) {
  width: 2rem;
  height: 2rem;
}
.sticker {
  flex: none;
  border-radius: 9999px;
  background: #ff6a1a;
  color: #1a0d00;
  padding: 0.15rem 0.45rem;
  font-size: 0.75rem;
  font-weight: 800;
}
</style>
