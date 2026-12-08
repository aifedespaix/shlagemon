<script setup lang="ts">
import type { ItemId } from '~/data/items'
import { STAT_POTION_IDS } from '~/stores/autoPotion'

/**
 * Pastille ⚡ du header : nombre d'effets actifs, point quand un Auto est armé.
 * Visible dès que le joueur a (ou a eu) une potion de stat. Ouvre BoostModal.
 */
const { t } = useI18n()
const dex = useShlagedexStore()
const auto = useAutoPotionStore()
const inventory = useInventoryStore()
const open = ref(false)

const activeCount = computed(() => dex.effects.length)
const hasStock = computed(() => STAT_POTION_IDS.some(id => (inventory.items[id as ItemId] ?? 0) > 0))
const visible = computed(() => activeCount.value > 0 || auto.activeCount > 0 || hasStock.value)
const label = computed(() => t('components.boost.Chip.label', { n: activeCount.value }))
</script>

<template>
  <template v-if="visible">
    <UiButton
      v-tooltip.bottom="label"
      type="icon"
      size="xs"
      class="relative"
      :aria-label="label"
      aria-haspopup="dialog"
      @click="open = true"
    >
      <div class="i-carbon-flash" :class="activeCount > 0 ? 'text-brand-ink' : ''" />
      <span v-if="activeCount > 0" class="ml-0.5 text-[11px] font-bold leading-none">{{ activeCount }}</span>
      <span
        v-if="auto.activeCount > 0"
        class="absolute right-0 top-0 h-1.5 w-1.5 rounded-full bg-green-500"
        aria-hidden="true"
      />
      <span
        v-else-if="!auto.seen"
        class="absolute right-0 top-0 h-1.5 w-1.5 rounded-full bg-amber-500"
        aria-hidden="true"
      />
    </UiButton>
    <BoostModal v-model="open" />
  </template>
</template>
