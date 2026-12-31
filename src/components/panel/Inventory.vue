<script setup lang="ts">
import type { Component } from 'vue'
import type { OwnedEntry } from '~/composables/useWornItems'
import type { BallId } from '~/data/items/shlageball'
import type { Item, ItemCategory } from '~/type/item'
import { defineComponent, h } from 'vue'
import { keepBestTiers, useWornItems } from '~/composables/useWornItems'
import {
  badgeBox as badgeBoxItem,
  eggBox as eggBoxItem,
  fabulousPotion,
  mysteriousPotion,
  odorElixir,
  slipItems,
  specialPotion,
} from '~/data/items'
import { isThrowable } from '~/data/items/throwables'
import { toast } from '~/modules/toast'
import { APPEAU_CASE_ID } from '~/stores/appeau'
import { useKingPotionStore } from '~/stores/kingPotion'
import { isPotion } from '~/utils/arenaPotion'
import { filterBySearchIndex, normalize, normalizeQuery } from '~/utils/shopList'
import InventoryItemCard from '../inventory/ItemCard.vue'

const { t } = useI18n()
const audio = useAudioStore()
const inventory = useInventoryStore()
const equipment = useEquipmentStore()
const lootBox = useLootBoxStore()
const eggBox = useEggBoxStore()
const badgeBox = useBadgeBoxStore()
const ballStore = useBallStore()
const evoItemStore = useEvolutionItemStore()
const wearableStore = useWearableItemStore()
const kingPotion = useKingPotionStore()
const throws = useThrowStore()
const kingPotionIds = [fabulousPotion.id, mysteriousPotion.id, specialPotion.id]
const odorElixirStore = useOdorElixirStore()
const slipItemStore = useSlipItemStore()
const filter = useInventoryFilterStore()
const featureLock = useFeatureLockStore()
const usage = useItemUsageStore()
const panel = useMainPanelStore()
const battleCooldown = useBattleItemCooldownStore()
const sortOptions = [
  {
    label: t('components.panel.Inventory.sort.type'),
    value: 'type',
  },
  {
    label: t('components.panel.Inventory.sort.name'),
    value: 'name',
  },
  {
    label: t('components.panel.Inventory.sort.price'),
    value: 'price',
  },
]
const categoryOptions = [
  {
    label: t('components.panel.Inventory.category.battle'),
    value: 'battle',
    icon: 'i-carbon:crossroads',
  },
  {
    label: t('components.panel.Inventory.category.active'),
    value: 'actif',
    icon: 'i-carbon-flash',
  },
  {
    label: t('components.panel.Inventory.category.passive'),
    value: 'passif',
    icon: 'i-carbon-timer',
  },
  {
    label: t('components.panel.Inventory.category.utility'),
    value: 'utilitaire',
    icon: 'i-carbon-tool-box',
  },
  {
    label: t('components.panel.Inventory.category.activable'),
    value: 'activable',
    icon: 'i-carbon:touch-1-filled',
  },
] as const

const isTrainerBattle = computed(() => panel.current === 'trainerBattle')
const dex = useShlagedexStore()

const worn = useWornItems()
/** Tout ce qu'on possède : le sac, et le matos porté si on veut le voir. */
const ownedEntries = computed<OwnedEntry[]>(() => [
  ...inventory.list.map(e => ({ key: e.item.id, item: e.item, qty: e.qty })),
  ...(filter.showWorn
    ? worn.value
    : []),
])
const bestEntries = computed(() => keepBestTiers(ownedEntries.value))
const hiddenCount = computed(() => ownedEntries.value.length - bestEntries.value.length)
const bestToggle = useBestOnlyToggle(() => bestEntries.value.length)
const toggles = computed(() => [
  ...(hiddenCount.value
    ? [bestToggle.value]
    : []),
  ...(worn.value.length
    ? [
        {
          key: 'worn',
          icon: 'i-mdi:hanger',
          label: t('components.panel.Inventory.showWorn'),
          hint: t('components.panel.Inventory.showWornHint'),
          count: worn.value.length,
          active: filter.showWorn,
        },
      ]
    : []),
])
function onToggle(key: string) {
  if (key === 'best')
    filter.bestOnly = !filter.bestOnly
  else
    filter.showWorn = !filter.showWorn
}
/** Entrées affichées dans les onglets (la recherche, elle, fouille tout). */
const entries = computed(() => filter.bestOnly ? bestEntries.value : ownedEntries.value)

const availableCategories = computed(() =>
  [
    ...categoryOptions,
  ]
    .filter((opt) => {
      if (isTrainerBattle.value && opt.value === 'battle')
        return true
      return entries.value.some(entry => entry.item.category === opt.value)
    })
    .map(opt => ({
      label: {
        text: opt.label,
        icon: opt.icon,
      },
      value: opt.value,
      disabled: isTrainerBattle.value && opt.value !== 'battle',
    })),
)

const activeTab = ref(0)
const categories = computed(() => availableCategories.value)

const newItemCountByCategory = computed(() => {
  const counts: Partial<Record<ItemCategory, number>> = {}
  for (const { item } of inventory.list) {
    if (!usage.used[item.id] && item.category)
      counts[item.category] = (counts[item.category] || 0) + 1
  }
  return counts
})

/** Même grille que le Shlagédex : une colonne en liste, tuiles auto-ajustées en grille. */
const listClass = computed(() => filter.view === 'grid'
  ? 'grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-1.5 content-start'
  : 'flex flex-col gap-1')

const tabComponents = new Map<ItemCategory | 'all', Component>()
function sell(id: Item['id']) {
  if (!inventory.items[id])
    return
  inventory.sell(id)
  audio.playSynthSfx('shCoins')
}

function getTabComponent(category: ItemCategory | 'all') {
  if (tabComponents.has(category))
    return tabComponents.get(category)!
  const comp = defineComponent({
    name: `InventoryTab_${category}`,
    setup() {
      const list = getList(category)
      return () => h('div', {
        class: [listClass.value, 'tiny-scrollbar overflow-x-hidden overflow-y-auto p-1'],
      }, list.value.map(entry =>
        h(InventoryItemCard, {
          key: entry.key,
          item: entry.item,
          qty: entry.qty,
          layout: filter.view,
          disabled: !entry.holder && isCardDisabled(entry.item),
          actionDisabled: entry.holder
            // Retirer un objet tenu est aussi un changement : pas en combat de dresseur.
            ? featureLock.isInventoryLocked || isTrainerBattle.value
            : isActionDisabled(entry.item),
          holder: entry.holder,
          onUse: () => onUse(entry.item),
          onSell: () => sell(entry.item.id),
          onUnequip: () => entry.holder && equipment.unequip(entry.holder.id),
        })))
    },
  })
  tabComponents.set(category, comp)
  return comp
}

/**
 * Marks all items of a given category as used to clear its badge.
 *
 * @param category - Target item category.
 */
function markCategoryUsed(category: ItemCategory) {
  for (const { item } of inventory.list) {
    if (item.category === category)
      usage.markUsed(item.id)
  }
}

const tabs = computed(() =>
  categories.value.map((cat) => {
    const count = newItemCountByCategory.value[cat.value] || 0
    return {
      label: cat.label,
      component: getTabComponent(cat.value),
      highlight: count > 0,
      badge: count,
      markAllSeen: () => {
        markCategoryUsed(cat.value)
      },
      disabled: cat.disabled,
      tooltip: cat.label.text,
    }
  }),
)

watch(() => filter.category, (val) => {
  const idx = categories.value.findIndex(c => c.value === val)
  if (idx !== -1 && idx !== activeTab.value)
    activeTab.value = idx
}, { immediate: true })

watch(activeTab, (val) => {
  const cat = categories.value[val]?.value
  if (cat && cat !== filter.category)
    filter.category = cat
})

watch(availableCategories, (cats) => {
  if (!cats.length)
    filter.category = 'all'
  else if (!cats.some(c => c.value === filter.category))
    filter.category = cats.find(c => !c.disabled)?.value ?? cats[0].value
  // L'onglet « Boîtes » apparaît et disparaît : on garde la même catégorie active.
  const idx = cats.findIndex(c => c.value === filter.category)
  if (idx !== -1 && idx !== activeTab.value)
    activeTab.value = idx
}, { immediate: true })

watch(isTrainerBattle, (val) => {
  if (val)
    filter.category = 'battle'
}, { immediate: true })

function getList(category: ItemCategory | 'all') {
  return computed(() => {
    let list = entries.value.slice()
    if (category !== 'all')
      list = list.filter(e => e.item.category === category)
    else if (isTrainerBattle.value)
      list = list.filter(e => e.item.category === 'battle')
    return sortEntries(list)
  })
}

/** Tri commun aux onglets et aux résultats de recherche. */
function sortEntries<T extends { item: Item }>(entries: T[]): T[] {
  const list = entries.slice()
  switch (filter.sortBy) {
    case 'type':
      list.sort((a, b) => {
        const typeComp = (a.item.type || '').localeCompare(b.item.type || '')
        if (typeComp !== 0)
          return typeComp
        return (a.item.power || 0) - (b.item.power || 0)
      })
      break
    case 'name':
      list.sort((a, b) =>
        t(a.item.name).localeCompare(t(b.item.name)),
      )
      break
    case 'price':
      list.sort((a, b) => (a.item.price ?? 0) - (b.item.price ?? 0))
      break
  }
  if (!filter.sortAsc)
    list.reverse()
  return list
}

/** Index de noms normalisés, recalculé seulement quand l'inventaire ou la langue change. */
const searchIndex = computed(() => {
  const index = new Map<string, string>()
  for (const { item } of ownedEntries.value)
    index.set(item.id, normalize(t(item.name)))
  return index
})
/** Saisie différée : le filtre ne se recalcule pas à chaque frappe. */
const debouncedSearch = refDebounced(computed(() => filter.search), 120)
/** La recherche est active dès qu'elle est remplie (le texte brut, pas le différé, pour réagir au vidage). */
const searching = computed(() => normalizeQuery(filter.search).length > 0)
/** Résultats : tous les objets, quelle que soit la catégorie (hors combat de dresseur : objets de combat seulement). */
const searchResults = computed(() => {
  let list = ownedEntries.value.slice()
  if (isTrainerBattle.value)
    list = list.filter(e => e.item.category === 'battle')
  return sortEntries(filterBySearchIndex(list, debouncedSearch.value, searchIndex.value))
})
const filteredList = getList('all')
function clearSearch() {
  filter.search = ''
}

/** Objet inutilisable (verrou, combat de dresseur, recharge, évolution impossible). */
function isUnusable(item: Item) {
  if (featureLock.isInventoryLocked)
    return true
  if (dex.effectsSuspended && isPotion(item))
    return true
  if (isTrainerBattle.value && item.category !== 'battle')
    return true
  if (item.category === 'battle' && battleCooldown.isActive)
    return true
  if (item.type === 'evolution' && !evoItemStore.canUse(item))
    return true
  return false
}

/** Carte grisée et inerte : seulement si le réglage « griser » est actif. */
function isCardDisabled(item: Item) {
  return filter.dimUnusable && isUnusable(item)
}

function isActionDisabled(item: Item) {
  if (isUnusable(item))
    return true
  if ('catchBonus' in item)
    return ballStore.current === item.id
  if (kingPotionIds.includes(item.id))
    return kingPotion.current === item.id
  if (isThrowable(item.id))
    return throws.current === item.id
  return false
}

function onUse(item: Item) {
  if (featureLock.isInventoryLocked)
    return
  if ('catchBonus' in item) {
    ballStore.equip(item.id as BallId)
    usage.markUsed(item.id)
    toast(t('components.panel.Inventory.equip', {
      item: t(item.name),
    }), { category: 'money', level: 0, pop: true })
  }
  else if (kingPotionIds.includes(item.id) || isThrowable(item.id)) {
    if (isThrowable(item.id))
      throws.current = item.id
    else
      kingPotion.equip(item.id)
    usage.markUsed(item.id)
    toast(t('components.panel.Inventory.equip', {
      item: t(item.name),
    }), { category: 'money', level: 0, pop: true })
  }
  else if (item.type === 'evolution') {
    evoItemStore.open(item)
  }
  else if (item.id === 'space-croa') {
    useCroaModal().show()
    usage.markUsed(item.id)
  }
  else if (item.wearable) {
    wearableStore.open(item)
  }
  else if (item.id === odorElixir.id) {
    odorElixirStore.open(item)
  }
  else if (slipItems.some(slip => slip.id === item.id)) {
    slipItemStore.open(item)
  }
  else if (item.id === eggBoxItem.id) {
    eggBox.open()
    usage.markUsed(item.id)
  }
  else if (item.id === APPEAU_CASE_ID) {
    useAppeauModalStore().open()
    usage.markUsed(item.id)
  }
  else if (item.id === badgeBoxItem.id) {
    badgeBox.open()
    usage.markUsed(item.id)
  }
  else {
    if (inventory.useItem(item.id))
      usage.markUsed(item.id)
  }
}
</script>

<template>
  <section v-if="inventory.list.length || worn.length || lootBox.count" class="h-full w-full flex flex-col gap-1 overflow-hidden">
    <!-- Recherche + tri au-dessus des catégories ; la recherche outrepasse la catégorie -->
    <UiListToolbar
      v-model:search="filter.search"
      v-model:sort-by="filter.sortBy"
      v-model:sort-asc="filter.sortAsc"
      v-model:view="filter.view"
      class="px-2 pt-1"
      :options="sortOptions"
      :search-placeholder="t('components.panel.Inventory.search')"
    >
      <template #actions>
        <button
          v-tooltip="filter.dimUnusable ? t('components.panel.Inventory.dimOn') : t('components.panel.Inventory.dimOff')"
          type="button"
          class="list-toolbar-btn"
          :aria-pressed="filter.dimUnusable"
          :aria-label="filter.dimUnusable ? t('components.panel.Inventory.dimOn') : t('components.panel.Inventory.dimOff')"
          @click="filter.dimUnusable = !filter.dimUnusable"
        >
          <div :class="filter.dimUnusable ? 'i-carbon-view-off' : 'i-carbon-view'" aria-hidden="true" />
        </button>
        <LootboxButton v-if="lootBox.count || lootBox.lastOpening" />
        <BoostChip />
      </template>
    </UiListToolbar>
    <p v-if="dex.effectsSuspended" class="mx-2 flex items-center gap-1 rounded bg-amber-100 px-2 py-1 text-xs text-amber-900 dark:bg-amber-900/40 dark:text-amber-200" data-test="inventory-arena-potions">
      <span class="i-carbon:pause shrink-0" aria-hidden="true" />
      {{ t('components.panel.Inventory.potionsPaused') }}
    </p>
    <!-- Filtres d'affichage, sur une ligne comme les dossiers du Shlagédex -->
    <UiToggleBar v-if="toggles.length" class="mx-2" :options="toggles" @toggle="onToggle" />
    <div
      v-if="searching"
      class="tiny-scrollbar mt-1 min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-1"
      :class="listClass"
      data-testid="inventory-search-results"
    >
      <InventoryItemCard
        v-for="entry in searchResults"
        :key="entry.key"
        :item="entry.item"
        :qty="entry.qty"
        :layout="filter.view"
        :holder="entry.holder"
        :disabled="!entry.holder && isCardDisabled(entry.item)"
        :action-disabled="entry.holder ? featureLock.isInventoryLocked : isActionDisabled(entry.item)"
        @use="onUse(entry.item)"
        @sell="sell(entry.item.id)"
        @unequip="entry.holder && equipment.unequip(entry.holder.id)"
      />
      <div v-if="!searchResults.length" class="flex flex-col items-center gap-2 px-2 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
        <p>{{ t('components.panel.Inventory.noResults') }}</p>
        <UiButton type="default" class="text-xs" @click="clearSearch">
          {{ t('components.panel.Inventory.clearSearch') }}
        </UiButton>
      </div>
    </div>
    <UiTabs
      v-else-if="availableCategories.length > 0"
      v-model="activeTab"
      is-small
      :tabs="tabs"
      class="mt-2 flex-1"
      icons-only
    />
    <div
      v-else
      class="tiny-scrollbar overflow-x-hidden overflow-y-auto p-1"
      :class="listClass"
    >
      <InventoryItemCard
        v-for="entry in filteredList"
        :key="entry.key"
        :item="entry.item"
        :qty="entry.qty"
        :layout="filter.view"
        :holder="entry.holder"
        :disabled="!entry.holder && isCardDisabled(entry.item)"
        :action-disabled="entry.holder ? featureLock.isInventoryLocked : isActionDisabled(entry.item)"
        @use="onUse(entry.item)"
        @sell="sell(entry.item.id)"
        @unequip="entry.holder && equipment.unequip(entry.holder.id)"
      />
    </div>
  </section>
  <InventoryEvolutionItemModal />
  <InventoryChromaticPotionModal />
  <InventoryOdorElixirModal />
  <InventorySlipItemModal />
  <InventoryItemShortcutModal />
  <EggBoxModal />
  <BadgeBoxModal />
</template>
