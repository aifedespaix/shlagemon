import { defineStore } from 'pinia'

/**
 * Fenêtre d'ouverture d'une boîte. `boxId` désigne la boîte en attente à
 * ouvrir ; sans identifiant, la fenêtre rejoue la dernière ouverture.
 */
export const useLootBoxModalStore = defineStore('lootBoxModal', () => {
  const isVisible = ref(false)
  const boxId = ref<string | null>(null)

  function openBox(id: string) {
    boxId.value = id
    isVisible.value = true
  }

  function replay() {
    boxId.value = null
    isVisible.value = true
  }

  function close() {
    isVisible.value = false
  }

  return {
    isVisible,
    boxId,
    openBox,
    replay,
    close,
  }
})
