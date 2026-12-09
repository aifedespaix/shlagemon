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

  function openBox(id: string) {
    batch.value = false
    boxId.value = id
    isVisible.value = true
  }

  /** Ouvre toutes les boîtes en attente d'un coup et montre le récapitulatif. */
  function openAll() {
    if (!useLootBoxStore().openAll())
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
