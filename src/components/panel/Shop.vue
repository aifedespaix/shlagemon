<script setup lang="ts">
import { useBackdropClick } from '~/composables/useBackdropClick'

const panel = useMainPanelStore()
const game = useGameStore()
const { t } = useI18n()
const { fmt } = useNumberFormat()
const { discounted, priceOf } = useVillageOccupation()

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

function pickCategory(index: number) {
  filter.search = ''
  activeTab.value = index
}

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

/** Les articles au prix du village : remise une fois libéré. */
const pricedItems = computed(() => visibleItems.value.map(item => ({
  ...item,
  price: priceOf(item),
})))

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
    village
    v-bind="$attrs"
    :limit-size="false"
    :show-footer="false"
    @exit="closeShop"
  >
    <div ref="swipeZone" class="relative min-h-0 flex flex-1 flex-col">
      <ShopFilters
        v-model:search="filter.search"
        v-model:sort="filter.sort"
        v-model:hide-lower="filter.hideLower"
        :show-tools="showTools"
        :searching="searching"
        :hidden-count="hiddenCount"
        :sort-options="sortOptions"
        :categories="availableCategories"
        :active="activeTab"
        @category="pickCategory"
      />

      <p v-if="discounted" class="px-2 pb-1 text-center text-xs text-green-700 font-bold dark:text-green-400">
        {{ t('components.panel.Shop.freed') }}
      </p>

      <!-- Liste d'articles : une colonne, grosses cartes tactiles -->
      <p v-if="!visibleItems.length" class="px-2 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
        {{ t('components.panel.Shop.empty') }}
      </p>
      <div
        role="list"
        class="tiny-scrollbar mx-auto max-w-[70rem] min-h-0 w-full flex flex-1 flex-col gap-2 overflow-x-hidden overflow-y-auto px-1 pb-2"
        md="grid grid-cols-2 auto-rows-min"
      >
        <ShopItemCard
          v-for="item in pricedItems"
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
