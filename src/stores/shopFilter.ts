import type { ItemCategory } from '~/type/item'
import type { ShopSort } from '~/utils/shopList'
import { defineStore } from 'pinia'

export const useShopFilterStore = defineStore('shopFilter', () => {
  const category = ref<ItemCategory | 'all'>('all')
  const search = ref('')
  const sort = ref<ShopSort>('logical')
  const hideLower = ref(true)

  function reset() {
    category.value = 'all'
    search.value = ''
  }

  return {
    category,
    search,
    sort,
    hideLower,
    reset,
  }
}, {
  persist: {
    // La recherche est volontairement éphémère.
    pick: ['category', 'sort', 'hideLower'],
  },
})
