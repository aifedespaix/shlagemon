import type { ItemCategory } from '~/type/item'
import { defineStore } from 'pinia'

export type InventorySort = 'name' | 'type' | 'price'

export const useInventoryFilterStore = defineStore('inventoryFilter', () => {
  const search = ref('')
  const sortBy = ref<InventorySort>('name')
  const sortAsc = ref(true)
  const category = ref<ItemCategory | 'all'>('all')
  /** Présentation : lignes ou tuiles (comme le Shlagédex, mais réglage propre). */
  const view = useLocalStorage<'list' | 'grid'>('inventoryView', 'list')
  /** Griser les objets inutilisables (sinon ils restent cliquables, seule l'action est bloquée). */
  const dimUnusable = useLocalStorage('inventoryDimUnusable', true)

  /** « La crème de la crasse » : seulement l'objet le plus costaud de chaque famille (inventaire et choix d'un objet). */
  const bestOnly = useLocalStorage('inventoryBestOnly', false)
  /** Montrer aussi le matos porté par un Shlagémon. */
  const showWorn = useLocalStorage('inventoryShowWorn', true)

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
    bestOnly,
    showWorn,
    reset,
    setHydrating,
  }
}, {
  persist: sortDirectionPersistHooks,
})
