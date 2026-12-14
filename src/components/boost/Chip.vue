<script setup lang="ts">
import type { ItemId } from '~/data/items'
import { STAT_POTION_IDS } from '~/stores/autoPotion'

/**
 * Bouton « Potions actives » de la barre de l'inventaire : petit bouton
 * carré, comme le Multi-EXP du Shlagédex. Pastille = effets en cours,
 * point ambré = nouveauté non vue. Ouvre BoostModal.
 * Visible dès que le joueur a (ou a eu) une potion de stat.
 */
const { t } = useI18n()
const dex = useShlagedexStore()
const auto = useAutoPotionStore()
const inventory = useInventoryStore()
const open = ref(false)

const activeCount = computed(() => dex.effects.length)
const hasStock = computed(() => STAT_POTION_IDS.some(id => (inventory.items[id as ItemId] ?? 0) > 0))
const visible = computed(() => activeCount.value > 0 || auto.activeCount > 0 || hasStock.value)
const summary = computed(() => {
  const parts: string[] = []
  if (activeCount.value > 0)
    parts.push(t('components.boost.Chip.running', { n: activeCount.value }))
  if (auto.activeCount > 0)
    parts.push(t('components.boost.Chip.autoOn', { n: auto.activeCount }))
  if (auto.waitingCount > 0)
    parts.push(t('components.boost.Chip.waiting', { n: auto.waitingCount }))
  return parts.length
    ? parts.join(' · ')
    : t('components.boost.Chip.none')
})
const label = computed(() => `${t('components.boost.Chip.title')} : ${summary.value}`)
</script>

<template>
  <template v-if="visible">
    <UiButton
      v-tooltip="label"
      :aria-label="label"
      :class="{ 'saturate-0': activeCount === 0 && auto.activeCount === 0 }"
      size="sm"
      variant="outline"
      type="primary"
      aria-haspopup="dialog"
      @click="open = true"
    >
      <span class="i-carbon-flash" aria-hidden="true" />
      <span
        v-if="activeCount > 0"
        class="pointer-events-none absolute right-0.5 top-0.5 h-3 min-w-3 inline-flex items-center justify-center rounded-full bg-[rgb(var(--brand-600))] px-0.5 text-[8px] text-white font-semibold leading-3 tabular-nums"
        aria-hidden="true"
      >{{ activeCount }}</span>
      <span
        v-if="!auto.seen"
        class="pointer-events-none absolute bottom-0.5 right-0.5 h-2 w-2 rounded-full bg-amber-500"
        aria-hidden="true"
      />
    </UiButton>
    <BoostModal v-model="open" />
  </template>
</template>
