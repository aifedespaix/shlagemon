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
export type DexStatus = 'open' | 'done' | 'all'

export const useDexFilterStore = defineStore('dexFilter', () => {
  const search = ref('')
  const sortBy = ref<DexSort>('level')
  const sortAsc = ref(false)
  /** Présentation de la liste : lignes ou tuiles (conservée entre les visites). */
  const view = useLocalStorage<'list' | 'grid'>('dexView', 'list')

  const status = useLocalStorage<DexStatus>('dexStatus', 'open')
  /** Étoile : ne montrer que les favoris, quel que soit le dossier. */
  const favOnly = useLocalStorage('dexFavOnly', false)
  // Ancien dossier « Favoris » : devenu l'étoile.
  if ((status.value as string) === 'fav') {
    status.value = 'all'
    favOnly.value = true
  }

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
    favOnly,
    reset,
    setHydrating,
  }
}, {
  persist: sortDirectionPersistHooks,
})
