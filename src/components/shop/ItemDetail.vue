<script setup lang="ts">
import type { Item } from '~/type/item'
import { itemFilter } from '~/utils/itemVisual'

const props = withDefaults(defineProps<{ item: Item, qty?: number }>(), { qty: 1 })

const emit = defineEmits<{ (e: 'update:qty', value: number): void }>()

const { t } = useI18n()

const game = useGameStore()
const qty = ref(props.qty)

// Visual effect if item is a capture ball
const ballFilter = computed(() => itemFilter(props.item))

const unitPrice = computed(() => props.item.price ?? 0)

function balanceFor(currency: Item['currency'] | undefined) {
  switch (currency) {
    case 'shlagidiamond':
      return game.shlagidiamond
    case 'shlagpur':
      return game.shlagpur
    default:
      return game.shlagidolar
  }
}

const maxQty = computed(() => {
  const price = unitPrice.value
  if (price <= 0)
    return 999
  const affordable = Math.floor(balanceFor(props.item.currency) / price)
  return Math.max(1, affordable)
})

watch(() => props.qty, (v) => {
  qty.value = v
})

watch(qty, (v) => {
  emit('update:qty', v)
})

const details = computed(() =>
  t(
    props.item.details ?? props.item.description,
    props.item.details ? props.item.detailsParams : props.item.descriptionParams,
  ),
)
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center gap-3">
      <div class="h-16 w-16 flex shrink-0 items-center justify-center rounded-2xl bg-gray-100 dark:bg-gray-800">
        <div
          v-if="props.item.icon"
          class="h-12 w-12"
          :class="[props.item.iconClass, props.item.icon]"
        />
        <img
          v-else-if="props.item.image"
          loading="lazy"
          decoding="async"
          :src="props.item.image"
          :alt="t(props.item.name)"
          class="h-12 w-12 object-contain"
          :style="ballFilter"
        >
      </div>
      <div class="min-w-0 flex flex-col">
        <h3 class="text-lg font-bold leading-tight">
          {{ t(props.item.name) }}
        </h3>
        <div class="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
          {{ t('components.shop.ItemDetail.unitPrice') }}
          <UiCurrencyAmount :amount="props.item.price ?? 0" :currency="props.item.currency ?? 'shlagidolar'" />
        </div>
      </div>
    </div>

    <p class="text-sm leading-snug">
      {{ details }}
    </p>

    <UiQuantityPicker v-model="qty" :min="1" :max="maxQty" />
  </div>
</template>
