import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'

/** Modale « utiliser un objet » ouverte depuis la fiche d'un Shlagémon. */
export const useUseItemModalStore = defineStore('useItemModal', () => {
  const { isVisible, open: openModal, close } = createModalStore()
  const currentMon = ref<DexShlagemon | null>(null)

  function open(mon: DexShlagemon) {
    currentMon.value = mon
    openModal()
  }

  return { isVisible, currentMon, open, close }
})
