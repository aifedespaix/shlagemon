<script setup lang="ts">
import type { ItemId } from '~/data/items'
import { STAT_POTION_IDS } from '~/stores/autoPotion'

/**
 * Entrée « Potions actives » en tête de l'inventaire : bouton plat pleine
 * largeur, résumé (effets en cours, Auto armés). Ouvre BoostModal.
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
</script>

<template>
  <template v-if="visible">
    <button
      type="button"
      class="mx-2 min-h-11 flex items-center gap-2 border border-gray-200 rounded-lg bg-white px-3 text-left transition-colors dark:border-white/10 dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10"
      aria-haspopup="dialog"
      @click="open = true"
    >
      <span class="i-carbon-flash shrink-0 text-lg text-brand-ink" aria-hidden="true" />
      <span class="min-w-0 flex-1">
        <span class="block text-sm font-semibold leading-tight">{{ t('components.boost.Chip.title') }}</span>
        <span class="block truncate text-xs text-gray-500 dark:text-gray-400">{{ summary }}</span>
      </span>
      <span
        v-if="!auto.seen"
        class="h-2 w-2 shrink-0 rounded-full bg-amber-500"
        aria-hidden="true"
      />
      <span class="i-carbon-chevron-right shrink-0 text-gray-400" aria-hidden="true" />
    </button>
    <BoostModal v-model="open" />
  </template>
</template>
