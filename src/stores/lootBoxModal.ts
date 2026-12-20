import { defineStore } from 'pinia'

/**
 * Fenêtre d'ouverture d'une boîte. `boxId` désigne la boîte en attente à
 * ouvrir ; sans identifiant, la fenêtre rejoue la dernière ouverture.
 */
export const useLootBoxModalStore = defineStore('lootBoxModal', () => {
  const isVisible = ref(false)
  const boxId = ref<string | null>(null)
  /** Vrai quand la fenêtre montre le récapitulatif de « Tout ouvrir ». */
  const batch = ref(false)

  /**
   * Ouvre la fenêtre sur une boîte précise.
   * @returns `false` (sans rien ouvrir) si la boîte n'est plus en attente.
   */
  function openBox(id: string): boolean {
    if (!useLootBoxStore().pending.some(b => b.id === id))
      return false
    batch.value = false
    boxId.value = id
    isVisible.value = true
    return true
  }

  /** Ouvre toutes les boîtes en attente (ou celles de `ids`) d'un coup et montre le récapitulatif. */
  function openAll(ids?: string[]) {
    if (!useLootBoxStore().openAll(Math.random, ids))
      return
    batch.value = true
    boxId.value = null
    isVisible.value = true
  }

  function replay() {
    batch.value = false
    boxId.value = null
    isVisible.value = true
  }

  function close() {
    isVisible.value = false
  }

  return {
    isVisible,
    boxId,
    batch,
    openBox,
    openAll,
    replay,
    close,
  }
})
