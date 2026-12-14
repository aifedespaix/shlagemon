import { defineStore } from 'pinia'

/** A screen that answers « back » by itself (see `useBackLayer`). */
export interface BackLayer {
  id: symbol
  /** Runs when « back » reaches this layer: close, step back, or ask for confirmation. */
  onBack: () => void
}

/** State of the « back » handling: the layers that answer it, and the quit confirmation. */
export const useBackNavigationStore = defineStore('backNavigation', () => {
  /** « Back to the main menu? » confirmation shown over the game. */
  const confirmOpen = ref(false)
  /** Registered layers, the last one is the top of the stack. */
  const layers = shallowRef<BackLayer[]>([])

  function register(layer: BackLayer): void {
    layers.value = [
      ...layers.value.filter(l => l.id !== layer.id),
      layer,
    ]
  }

  function unregister(id: symbol): void {
    layers.value = layers.value.filter(l => l.id !== id)
  }

  /** Top-most registered layer, `null` when none. */
  const top = computed<BackLayer | null>(() => layers.value[layers.value.length - 1] ?? null)

  return {
    confirmOpen,
    layers,
    top,
    register,
    unregister,
  }
})
