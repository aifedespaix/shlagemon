import { defineStore } from 'pinia'

/** Valeurs que le joueur peut mettre en avant dans la barre du haut. */
export const HEADER_STAT_IDS = [
  'dol',
  'dia',
  'pur',
  'chips',
  'level',
  'bonus',
  'dex',
  'shiny',
] as const
export type HeaderStatId = typeof HEADER_STAT_IDS[number]

export const MAX_HEADER_FAVORITES = 6
export const DEFAULT_HEADER_FAVORITES: HeaderStatId[] = [
  'dol',
  'dia',
  'pur',
  'bonus',
  'level',
  'dex',
]

/**
 * Favoris de la barre du haut, dans l'ordre choisi par le joueur.
 */
export const useHeaderStatsStore = defineStore('headerStats', () => {
  const favorites = ref<HeaderStatId[]>([...DEFAULT_HEADER_FAVORITES])

  /**
   * Ajoute ou retire un favori.
   *
   * @returns `false` quand la liste est pleine et que rien n'a changé.
   */
  function toggle(id: HeaderStatId): boolean {
    if (favorites.value.includes(id)) {
      favorites.value = favorites.value.filter(f => f !== id)
      return true
    }
    if (favorites.value.length >= MAX_HEADER_FAVORITES)
      return false
    favorites.value = [...favorites.value, id]
    return true
  }

  function reset() {
    favorites.value = [...DEFAULT_HEADER_FAVORITES]
  }

  return { favorites, toggle, reset }
}, {
  persist: true,
})
