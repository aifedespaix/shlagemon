<script setup lang="ts">
/**
 * Filtres de la boutique : catégories (même dessin que les dossiers du
 * Shlagédex), recherche, tri et bouton qui masque les versions inférieures.
 * La disposition suit la largeur du panneau, pas celle de l'écran :
 * téléphone = recherche, puis tri + bouton, puis catégories ;
 * panneau moyen = catégories puis outils ; panneau large = une seule ligne.
 */
import type { ShopSort } from '~/utils/shopList'

defineProps<{
  search: string
  sort: ShopSort
  hideLower: boolean
  showTools: boolean
  searching: boolean
  hiddenCount: number
  sortOptions: readonly { label: string, value: string }[]
  categories: { label: { text: string, icon: string }, value: string }[]
  active: number
}>()
const emit = defineEmits<{
  'update:search': [value: string]
  'update:sort': [value: ShopSort]
  'update:hideLower': [value: boolean]
  'category': [index: number]
}>()
const { t } = useI18n()
</script>

<template>
  <div class="shop-filters mx-auto max-w-[70rem] w-full shrink-0 px-1 pb-2">
    <div class="bar">
      <div
        v-if="categories.length > 1"
        class="categories h-9 min-w-0 flex overflow-hidden border border-gray-300 rounded-lg bg-white dark:border-gray-700 dark:bg-gray-900"
        role="group"
        :aria-label="t('components.panel.Shop.categories')"
      >
        <button
          v-for="(cat, i) in categories"
          :key="cat.value"
          type="button"
          class="category min-w-11 flex items-center justify-center gap-1.5 border-r border-gray-300 px-3 text-xs font-semibold transition-colors last:border-r-0 dark:border-gray-700"
          :class="active === i && !searching
            ? 'is-active bg-brand-500/15 text-brand-700 dark:text-brand-300'
            : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'"
          :aria-pressed="active === i && !searching"
          :aria-label="cat.label.text"
          @click="emit('category', i)"
        >
          <span :class="cat.label.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
          <span class="category-label truncate">{{ cat.label.text }}</span>
        </button>
      </div>

      <div v-if="showTools" class="tools">
        <UiSearchInput
          class="search"
          size="md"
          :model-value="search"
          :placeholder="t('components.panel.Shop.search')"
          @update:model-value="emit('update:search', $event)"
        />
        <div class="sort">
          <UiSelectOption
            size="md"
            :model-value="sort"
            :options="sortOptions"
            :aria-label="t('components.panel.Shop.sortLabel')"
            @update:model-value="emit('update:sort', $event as ShopSort)"
          />
        </div>
        <button
          v-tooltip.bottom="t('components.panel.Shop.hideLower')"
          type="button"
          data-test="shop-hide-lower"
          class="h-9 flex shrink-0 items-center justify-center gap-2 whitespace-nowrap border-2 rounded-lg px-3 text-xs font-semibold shadow-sm outline-none transition-colors disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-brand-500"
          :class="hideLower && !searching
            ? 'border-brand bg-brand-500/15 text-brand-700 dark:text-brand-300'
            : 'border-slate-400 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'"
          :aria-pressed="hideLower"
          :aria-label="t('components.panel.Shop.hideLower')"
          :disabled="searching"
          @click="emit('update:hideLower', !hideLower)"
        >
          <span :class="hideLower && !searching ? 'i-carbon:view-off' : 'i-carbon:view'" class="shrink-0 text-base" aria-hidden="true" />
          <span>{{ t('components.panel.Shop.hideLowerShort') }}</span>
          <span v-if="hiddenCount" class="font-normal tabular-nums">{{ hiddenCount }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.shop-filters {
  container-type: inline-size;
}
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.tools {
  display: flex;
  flex: 1 1 100%;
  flex-wrap: wrap;
  gap: 0.375rem;
}
.search {
  flex: 1 1 100%;
}
.sort {
  flex: 1 1 0;
  min-width: 0;
}
/* Téléphone : les catégories passent sous les outils, seule l'active est nommée. */
.categories {
  flex: 1 1 100%;
  order: 1;
}
.category {
  flex: 1 0 auto;
}
.category.is-active {
  flex-grow: 1.6;
}
.category:not(.is-active) .category-label {
  display: none;
}
@container (min-width: 32rem) {
  .categories {
    flex: 0 0 auto;
    order: 0;
  }
  .category:not(.is-active) .category-label {
    display: inline;
  }
  .category.is-active {
    flex-grow: 1;
  }
  /* Panneau moyen : les outils sur une ligne ; assez large, ils rejoignent les catégories. */
  .tools {
    flex: 1 1 32rem;
    flex-wrap: nowrap;
    justify-content: flex-end;
  }
  .search {
    flex: 1 1 10rem;
    max-width: 20rem;
  }
  .sort {
    flex: 0 0 11rem;
  }
}
</style>
