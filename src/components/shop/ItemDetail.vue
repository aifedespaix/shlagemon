<script setup lang="ts">
import type { Item } from '~/type/item'
import { ballHues } from '~/utils/ball'

const props = withDefaults(defineProps<{ item: Item, qty?: number }>(), { qty: 1 })

const emit = defineEmits<{ (e: 'update:qty', value: number): void }>()

const { t } = useI18n()

const game = useGameStore()
const qty = ref(props.qty)

// Visual effect if item is a capture ball
const ballFilter = computed(() =>
  'catchBonus' in props.item
    ? { filter: `hue-rotate(${ballHues[props.item.id]})` }
    : {},
)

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

const steps = [1, 10, 100, 1000]

const availableSteps = computed(() =>
  steps.filter((step) => {
    if (step === 1)
      return true
    const price = unitPrice.value
    if (price <= 0)
      return true
    return balanceFor(props.item.currency) >= step * price
  }),
)

watch(() => props.qty, (v) => {
  qty.value = v
})

watch(qty, (v) => {
  if (v < 1)
    qty.value = 1
  else if (v > maxQty.value)
    qty.value = maxQty.value
  emit('update:qty', qty.value)
})

function adjustQty(v: number) {
  qty.value += v
}

function setMax() {
  qty.value = maxQty.value
}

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

    <div class="flex items-center justify-center gap-3">
      <button
        type="button"
        class="step-btn"
        :disabled="qty <= 1"
        :aria-label="t('components.shop.ItemDetail.less')"
        @click="adjustQty(-1)"
      >
        <span class="i-carbon:subtract h-6 w-6" />
      </button>
      <div class="w-28">
        <UiNumberInput v-model="qty" :min="1" :max="maxQty" class="!py-3 !text-xl !font-bold" />
      </div>
      <button
        type="button"
        class="step-btn"
        :disabled="qty >= maxQty"
        :aria-label="t('components.shop.ItemDetail.more')"
        @click="adjustQty(1)"
      >
        <span class="i-carbon:add h-6 w-6" />
      </button>
    </div>

    <div class="flex flex-wrap items-center justify-center gap-2">
      <button
        v-for="step in availableSteps.filter(s => s > 1)"
        :key="step"
        type="button"
        class="chip-btn"
        :disabled="qty >= maxQty"
        @click="adjustQty(step)"
      >
        +{{ step.toLocaleString() }}
      </button>
      <button
        type="button"
        class="chip-btn chip-btn-max"
        :disabled="qty >= maxQty"
        @click="setMax"
      >
        MAX
      </button>
    </div>
  </div>
</template>

<style scoped>
.step-btn {
  display: flex;
  height: 3rem;
  width: 3rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: rgb(14 165 233 / 0.15);
  color: rgb(3 105 161);
  transition: transform 0.1s;
}
.step-btn:active:not(:disabled) {
  transform: scale(0.92);
}
.step-btn:disabled {
  opacity: 0.35;
}
.chip-btn {
  min-height: 2.75rem;
  min-width: 3.5rem;
  border-radius: 9999px;
  padding: 0 1rem;
  font-size: 0.875rem;
  font-weight: 700;
  background: rgb(156 163 175 / 0.2);
}
.chip-btn:active:not(:disabled) {
  transform: scale(0.95);
}
.chip-btn:disabled {
  opacity: 0.35;
}
.chip-btn-max {
  background: rgb(14 165 233 / 0.2);
  color: rgb(3 105 161);
}
</style>
