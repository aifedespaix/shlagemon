import { defineStore } from 'pinia'

/** Gestionnaire de loot boxes (modale) : liste des boîtes à ouvrir, ouverture une à une ou en lot. */
export const useLootBoxManagerStore = defineStore('lootBoxManager', () => {
  const isVisible = ref(false)

  function open() {
    isVisible.value = true
  }

  function close() {
    isVisible.value = false
  }

  return { isVisible, open, close }
})
