<script setup lang="ts">
import { useBackdropClick } from '~/composables/useBackdropClick'

const panel = useMainPanelStore()
const game = useGameStore()
const { t } = useI18n()
const { fmt } = useNumberFormat()

const {
  selectedItem,
  selectedQty,
  canBuy,
  selectItem,
  buy,
} = useShopPurchase()
const backdrop = useBackdropClick(() => (selectedItem.value = null))

const {
  filter,
  searching,
  showTools,
  hiddenCount,
  activeTab,
  availableCategories,
  visibleItems,
} = useShopTabs()

const sortOptions = computed(() => [
  {
    value: 'logical',
    label: t('components.panel.Shop.sort.logical'),
  },
  {
    value: 'priceAsc',
    label: t('components.panel.Shop.sort.priceAsc'),
  },
  {
    value: 'priceDesc',
    label: t('components.panel.Shop.sort.priceDesc'),
  },
  {
    value: 'name',
    label: t('components.panel.Shop.sort.name'),
  },
])

onMounted(() => {
  filter.search = ''
})

// Glisser à gauche / à droite change de catégorie, comme dans l'inventaire.
const swipeZone = ref<HTMLElement | null>(null)
const categoriesNav = ref<HTMLElement | null>(null)
useSwipe(swipeZone, {
  threshold: 50,
  onSwipeEnd(_, dir) {
    if (selectedItem.value || searching.value)
      return
    const count = availableCategories.value.length
    if (dir === 'left' && activeTab.value < count - 1)
      activeTab.value++
    else if (dir === 'right' && activeTab.value > 0)
      activeTab.value--
  },
})

// Garde la puce active visible quand on change de catégorie en glissant.
watch(activeTab, async () => {
  await nextTick()
  categoriesNav.value
    ?.querySelector<HTMLElement>('[aria-pressed="true"]')
    ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
})

function balanceFor(currency: string | undefined) {
  switch (currency) {
    case 'shlagidiamond':
      return game.shlagidiamond
    case 'shlagpur':
      return game.shlagpur
    default:
      return game.shlagidolar
  }
}

function canAfford(item: { price?: number, currency?: string }) {
  return balanceFor(item.currency) >= (item.price ?? 0)
}

const total = computed(() => (selectedItem.value?.price ?? 0) * selectedQty.value)

function closeShop() {
  panel.showVillage()
}
</script>

<template>
  <LayoutTitledPanel
    :title="t('components.panel.Shop.title')"
    :exit-text="t('components.panel.Shop.exit')"
    v-bind="$attrs"
    :limit-size="false"
    :show-footer="false"
    @exit="closeShop"
  >
    <div ref="swipeZone" class="relative min-h-0 flex flex-1 flex-col">
      <!-- Recherche et tri : au-dessus des catégories, visibles dès que la boutique est bien remplie -->
      <div v-if="showTools" class="flex shrink-0 flex-col gap-2 px-1 pb-2">
        <div class="flex items-center gap-2">
          <UiSearchInput
            v-model="filter.search"
            class="min-w-0 flex-1"
            size="md"
            :placeholder="t('components.panel.Shop.search')"
          />
          <div class="w-36 shrink-0 sm:w-44">
            <UiSelectOption
              v-model="filter.sort"
              size="md"
              :options="sortOptions"
              :aria-label="t('components.panel.Shop.sortLabel')"
            />
          </div>
        </div>
        <UiCheckBox
          v-model="filter.hideLower"
          class="text-sm"
          :disabled="searching"
        >
          {{ t('components.panel.Shop.hideLower') }}
          <span v-if="hiddenCount" class="text-gray-500 dark:text-gray-400">({{ hiddenCount }})</span>
        </UiCheckBox>
      </div>

      <!-- Catégories : puces larges, défilables au pouce -->
      <nav
        v-if="availableCategories.length > 1"
        ref="categoriesNav"
        class="no-scrollbar flex shrink-0 gap-2 overflow-x-auto px-1 pb-2"
        :aria-label="t('components.panel.Shop.categories')"
      >
        <button
          v-for="(cat, i) in availableCategories"
          :key="cat.value"
          type="button"
          class="min-h-11 flex shrink-0 items-center gap-1 rounded-full px-4 text-sm font-semibold transition"
          :class="activeTab === i && !searching
            ? 'bg-sky-600 text-white shadow dark:bg-sky-500'
            : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'"
          :aria-pressed="activeTab === i && !searching"
          @click="filter.search = ''; activeTab = i"
        >
          <span :class="cat.label.icon" class="h-5 w-5" aria-hidden="true" />
          {{ cat.label.text }}
        </button>
      </nav>

      <!-- Liste d'articles : une colonne, grosses cartes tactiles -->
      <p v-if="!visibleItems.length" class="px-2 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
        {{ t('components.panel.Shop.empty') }}
      </p>
      <div
        role="list"
        class="tiny-scrollbar min-h-0 flex flex-1 flex-col gap-2 overflow-x-hidden overflow-y-auto px-1 pb-2"
        md="grid grid-cols-2 auto-rows-min"
      >
        <ShopItemCard
          v-for="item in visibleItems"
          :key="item.id"
          :item="item"
          :affordable="canAfford(item)"
          @click="selectItem(item)"
        />
      </div>

      <!-- Fiche article : panneau qui monte depuis le bas -->
      <Transition name="sheet">
        <div
          v-if="selectedItem"
          class="absolute inset-0 z-10 flex flex-col justify-end bg-black/40 md:items-center md:justify-center md:p-3"
          @pointerdown="backdrop.pointerdown"
          @pointerup="backdrop.pointerup"
          @click="backdrop.click"
        >
          <div
            class="tiny-scrollbar max-h-full flex flex-col gap-3 overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl md:max-w-md md:w-full md:rounded-2xl dark:bg-gray-900"
            role="dialog"
            aria-modal="true"
            :aria-label="t(selectedItem.name)"
          >
            <div class="mx-auto h-1.5 w-12 shrink-0 rounded-full bg-gray-300 md:hidden dark:bg-gray-700" aria-hidden="true" />
            <ShopItemDetail v-model:qty="selectedQty" :item="selectedItem" />
            <p v-if="!canBuy" class="text-center text-xs text-red-600 dark:text-red-400">
              {{ t('components.panel.Shop.notEnough') }}
            </p>
            <!-- Téléphone : boutons empilés sous le pouce. PC : fermer et acheter côte à côte. -->
            <div class="flex flex-col gap-2 md:flex-row-reverse md:justify-start">
              <UiButton
                :disabled="!canBuy"
                variant="plain"
                size="lg"
                class="w-full flex flex-wrap items-center gap-2 md:w-auto"
                @click="buy"
              >
                {{ t('components.panel.Shop.buy', { qty: fmt(selectedQty) }) }}
                <UiCurrencyAmount :amount="total" :currency="selectedItem.currency ?? 'shlagidolar'" />
              </UiButton>
              <UiButton
                variant="outline"
                tone="neutral"
                class="w-full gap-2 md:w-auto"
                @click="selectedItem = null"
              >
                <div class="i-carbon:close" />
                {{ t('components.panel.Shop.back') }}
              </UiButton>
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </LayoutTitledPanel>
</template>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  scrollbar-width: none;
}
.sheet-enter-active,
.sheet-leave-active {
  transition: background-color 0.2s;
}
.sheet-enter-active > div,
.sheet-leave-active > div {
  transition: transform 0.22s cubic-bezier(0.33, 1.02, 0.57, 1.01);
}
.sheet-enter-from,
.sheet-leave-to {
  background-color: transparent;
}
.sheet-enter-from > div,
.sheet-leave-to > div {
  transform: translateY(100%);
}
@media (min-width: 768px) {
  .sheet-enter-from > div,
  .sheet-leave-to > div {
    transform: translateY(1rem);
    opacity: 0;
  }
  .sheet-enter-active > div,
  .sheet-leave-active > div {
    transition:
      transform 0.18s ease,
      opacity 0.18s ease;
  }
}
</style>
