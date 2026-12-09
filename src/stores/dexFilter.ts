import { defineStore } from 'pinia'

export type DexSort
  = | 'level'
    | 'rarity'
    | 'name'
    | 'type'
    | 'shiny'
    | 'item'
    | 'attack'
    | 'defense'
    | 'count'
    | 'date'
    | 'evolution'
    | 'legendary'
    | 'lineage'

export const useDexFilterStore = defineStore('dexFilter', () => {
  const search = ref('')
  const sortBy = ref<DexSort>('level')
  const sortAsc = ref(false)

  const ascendingSorts: DexSort[] = ['name', 'type', 'date', 'evolution']
  const { setHydrating } = useSortDirectionDefault(sortBy, sortAsc, ascendingSorts)

  function reset() {
    search.value = ''
    sortBy.value = 'level'
    sortAsc.value = false
  }

  return {
    search,
    sortBy,
    sortAsc,
    reset,
    setHydrating,
  }
}, {
  persist: sortDirectionPersistHooks,
})
