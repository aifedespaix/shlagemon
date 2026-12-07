<script setup lang="ts">
const panel = useMainPanelStore()
const game = useGameStore()
const { t } = useI18n()

const {
  selectedItem,
  selectedQty,
  canBuy,
  selectItem,
  buy,
} = useShopPurchase()

const {
  activeTab,
  availableCategories,
  visibleItems,
} = useShopTabs()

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
    <div class="relative min-h-0 flex flex-1 flex-col">
      <!-- Catégories : puces larges, défilables au pouce -->
      <nav
        v-if="availableCategories.length > 1"
        class="no-scrollbar flex shrink-0 gap-2 overflow-x-auto px-1 pb-2"
        :aria-label="t('components.panel.Shop.categories')"
      >
        <button
          v-for="(cat, i) in availableCategories"
          :key="cat.value"
          type="button"
          class="min-h-11 flex shrink-0 items-center gap-1 rounded-full px-4 text-sm font-semibold transition"
          :class="activeTab === i
            ? 'bg-sky-600 text-white shadow dark:bg-sky-500'
            : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'"
          :aria-pressed="activeTab === i"
          @click="activeTab = i"
        >
          <span :class="cat.label.icon" class="h-5 w-5" aria-hidden="true" />
          {{ cat.label.text }}
        </button>
      </nav>

      <!-- Liste d'articles : une colonne, grosses cartes tactiles -->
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

      <!-- Barre du bas : quitter -->
      <div class="shrink-0 px-1 pt-1">
        <UiButton
          type="danger"
          variant="outline"
          size="lg"
          class="w-full flex gap-2"
          @click="closeShop"
        >
          <div class="i-carbon:exit" />
          {{ t('components.panel.Shop.exit') }}
        </UiButton>
      </div>

      <!-- Fiche article : panneau qui monte depuis le bas -->
      <Transition name="sheet">
        <div
          v-if="selectedItem"
          class="absolute inset-0 z-10 flex flex-col justify-end bg-black/40"
          @click.self="selectedItem = null"
        >
          <div
            class="tiny-scrollbar max-h-full flex flex-col gap-3 overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl dark:bg-gray-900"
            role="dialog"
            aria-modal="true"
            :aria-label="t(selectedItem.name)"
          >
            <div class="mx-auto h-1.5 w-12 rounded-full bg-gray-300 dark:bg-gray-700" aria-hidden="true" />
            <ShopItemDetail v-model:qty="selectedQty" :item="selectedItem" />
            <UiButton
              :disabled="!canBuy"
              type="primary"
              size="lg"
              class="w-full flex flex-wrap items-center gap-2"
              @click="buy"
            >
              {{ t('components.panel.Shop.buy', { qty: selectedQty }) }}
              <UiCurrencyAmount :amount="total" :currency="selectedItem.currency ?? 'shlagidolar'" />
            </UiButton>
            <p v-if="!canBuy" class="text-center text-xs text-red-600 dark:text-red-400">
              {{ t('components.panel.Shop.notEnough') }}
            </p>
            <UiButton
              variant="outline"
              size="md"
              class="w-full flex gap-2"
              @click="selectedItem = null"
            >
              <div class="i-carbon:close" />
              {{ t('components.panel.Shop.back') }}
            </UiButton>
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
</style>
