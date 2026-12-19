import type { StorageLike } from 'pinia-plugin-persistedstate'

/** Délai par défaut (ms) avant l'écriture effective dans le stockage. */
export const DEFAULT_PERSIST_DELAY = 1000

/**
 * Valeur dont la sérialisation est reportée jusqu'à l'écriture effective (voir
 * `lazySerializer`). Sérialiser les 170 Shlagémons coûte plusieurs ms : on ne le
 * fait qu'une fois par fenêtre, pas à chaque modification du store.
 */
export type LazyValue = () => string

function resolveValue(value: string | LazyValue): string {
  return typeof value === 'function'
    ? value()
    : value
}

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
  const pending = new Map<string, string | LazyValue>()
  let timer: ReturnType<typeof setTimeout> | null = null

  function flush(): void {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    const entries = [...pending]
    pending.clear()
    for (const [key, value] of entries)
      storage.setItem(key, resolveValue(value))
  }

  return {
    getItem(key) {
      const value = pending.get(key)
      return value === undefined
        ? storage.getItem(key)
        : resolveValue(value)
    },
    setItem(key, value) {
      pending.set(key, value)
      if (timer === null)
        timer = setTimeout(flush, delay)
    },
    flush,
  }
}

/**
 * Enveloppe un sérialiseur pour que `serialize` ne produise pas la chaîne tout
 * de suite mais une fonction que `createDebouncedStorage` appellera à l'écriture.
 * À n'utiliser qu'avec ce stockage (un autre recevrait une fonction).
 */
export function lazySerializer<T extends { serialize: (data: any) => string }>(serializer: T): T {
  return {
    ...serializer,
    serialize: (data: unknown) => (() => serializer.serialize(data)) as unknown as string,
  }
}
