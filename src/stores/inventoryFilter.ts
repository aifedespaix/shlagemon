import type { ItemCategory } from '~/type/item'
import { defineStore } from 'pinia'

export type InventorySort = 'name' | 'type' | 'price'

export const useInventoryFilterStore = defineStore('inventoryFilter', () => {
  const search = ref('')
  const sortBy = ref<InventorySort>('name')
  const sortAsc = ref(true)
  const category = ref<ItemCategory | 'all' | 'boites'>('all')
  /** Présentation : lignes ou tuiles (comme le Shlagédex, mais réglage propre). */
  const view = useLocalStorage<'list' | 'grid'>('inventoryView', 'list')
  /** Griser les objets inutilisables (sinon ils restent cliquables, seule l'action est bloquée). */
  const dimUnusable = useLocalStorage('inventoryDimUnusable', true)

  const ascendingSorts: InventorySort[] = ['name', 'type']
  const { setHydrating } = useSortDirectionDefault(sortBy, sortAsc, ascendingSorts)

  function reset() {
    search.value = ''
    sortBy.value = 'name'
    sortAsc.value = true
    category.value = 'all'
  }

  return {
    search,
    sortBy,
    sortAsc,
    category,
    view,
    dimUnusable,
    reset,
    setHydrating,
  }
}, {
  persist: sortDirectionPersistHooks,
})
