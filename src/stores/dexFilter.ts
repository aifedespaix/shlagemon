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
    | 'availability'

/** Dossier affiché : en cours (défaut), terminés (la « boîte d'archives »), ou tout. */
export type DexStatus = 'open' | 'done' | 'fav' | 'all'

export const useDexFilterStore = defineStore('dexFilter', () => {
  const search = ref('')
  const sortBy = ref<DexSort>('level')
  const sortAsc = ref(false)
  /** Présentation de la liste : lignes ou tuiles (conservée entre les visites). */
  const view = useLocalStorage<'list' | 'grid'>('dexView', 'list')

  const status = useLocalStorage<DexStatus>('dexStatus', 'open')

  const ascendingSorts: DexSort[] = [
    'name',
    'type',
    'date',
    'evolution',
    'availability',
  ]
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
    view,
    status,
    reset,
    setHydrating,
  }
}, {
  persist: sortDirectionPersistHooks,
})
