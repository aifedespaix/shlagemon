import type { StorageLike } from 'pinia-plugin-persistedstate'

/** Délai par défaut (ms) avant l'écriture effective dans le stockage. */
export const DEFAULT_PERSIST_DELAY = 1000

/** Stockage avec écritures différées, exposant un `flush` explicite. */
export interface DebouncedStorage extends StorageLike {
  /** Écrit immédiatement toutes les valeurs en attente. */
  flush: () => void
}

/**
 * Enveloppe un stockage synchrone (ex. `localStorage`) pour regrouper les
 * écritures rapprochées d'une même clé.
 *
 * Un store modifié à chaque seconde (PV en combat, temps de jeu…) ne
 * sérialise ainsi qu'une fois par fenêtre de `delay` ms. Les lectures
 * retournent toujours la valeur en attente, donc aucune donnée n'est perdue
 * entre deux écritures.
 *
 * @param storage - Stockage sous-jacent.
 * @param delay - Fenêtre de regroupement en millisecondes.
 */
export function createDebouncedStorage(storage: StorageLike, delay = DEFAULT_PERSIST_DELAY): DebouncedStorage {
  const pending = new Map<string, string>()
  let timer: ReturnType<typeof setTimeout> | null = null

  function flush(): void {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    for (const [key, value] of pending)
      storage.setItem(key, value)
    pending.clear()
  }

  return {
    getItem(key) {
      return pending.get(key) ?? storage.getItem(key)
    },
    setItem(key, value) {
      pending.set(key, value)
      if (timer === null)
        timer = setTimeout(flush, delay)
    },
    flush,
  }
}
