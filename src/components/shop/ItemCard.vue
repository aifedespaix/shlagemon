<script setup lang="ts">
import type { Item } from '~/type/item'

const props = defineProps<{ item: Item, affordable?: boolean }>()

const { t } = useI18n()

// Visual effect if item is a capture ball
</script>

<template>
  <button
    type="button"
    role="listitem"
    :aria-label="t(props.item.name)"
    class="min-h-18 w-full flex items-center gap-3 border border-gray-200 rounded-2xl bg-white p-2 text-left shadow-sm transition active:scale-[0.98] dark:border-gray-700 hover:border-sky-400 dark:bg-gray-800"
  >
    <div class="h-12 w-12 flex shrink-0 items-center justify-center rounded-xl bg-gray-100 dark:bg-gray-900">
      <ItemVisual :item="props.item" :alt="t(props.item.name)" class="h-9 w-9" />
    </div>

    <div class="min-w-0 flex flex-1 flex-col">
      <span class="truncate text-base font-bold leading-tight">{{ t(props.item.name) }}</span>
      <span class="line-clamp-2 text-xs text-gray-500 leading-snug dark:text-gray-400">{{ t(props.item.description, props.item.descriptionParams) }}</span>
    </div>

    <UiCurrencyAmount
      :amount="props.item.price ?? 0"
      :currency="props.item.currency ?? 'shlagidolar'"
      class="shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-sm font-semibold"
      :class="props.affordable === false ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300' : 'bg-gray-100 dark:bg-gray-900'"
    />
  </button>
</template>
