import type { PiniaPluginContext } from 'pinia'
import type { Ref } from 'vue'

/** Part of a store exposing the hydration switch returned by {@link useSortDirectionDefault}. */
interface SortDirectionStore {
  setHydrating: (value: boolean) => void
}

/**
 * Keeps `sortAsc` consistent with the selected sort key: switching to a key in
 * `ascendingSorts` sorts ascending, any other key sorts descending.
 *
 * The update is skipped while the store is being hydrated so a persisted
 * direction is never overwritten. Pair it with {@link sortDirectionPersistHooks}
 * in the store's `persist` options.
 *
 * @param sortBy - Selected sort key.
 * @param sortAsc - Sort direction (`true` = ascending).
 * @param ascendingSorts - Keys that default to an ascending order.
 * @returns `setHydrating`, to be exposed by the store for the persistence hooks.
 */
export function useSortDirectionDefault<T extends string>(
  sortBy: Ref<T>,
  sortAsc: Ref<boolean>,
  ascendingSorts: readonly T[],
) {
  let hydrating = false

  // `sync` so the watcher runs while the hydration flag is still set.
  watch(sortBy, (value) => {
    if (!hydrating)
      sortAsc.value = ascendingSorts.includes(value)
  }, { flush: 'sync' })

  function setHydrating(value: boolean): void {
    hydrating = value
  }

  return { setHydrating }
}

/** `persist` hooks toggling the hydration switch of {@link useSortDirectionDefault}. */
export const sortDirectionPersistHooks = {
  beforeHydrate: (ctx: PiniaPluginContext) => (ctx.store as unknown as SortDirectionStore).setHydrating(true),
  afterHydrate: (ctx: PiniaPluginContext) => (ctx.store as unknown as SortDirectionStore).setHydrating(false),
}
