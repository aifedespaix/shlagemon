import type { TypeName } from '~/type'
import { defineStore } from 'pinia'

/**
 * Visibilité de la modale d'infos d'un type (forces, faiblesses, résistances)
 * et type affiché. Pas de changement d'onglet mobile : le combat reste visible.
 */
export const useTypeInfoModalStore = defineStore('typeInfoModal', () => {
  const { isVisible, open: openModal, close } = createModalStore()
  const typeId = ref<TypeName | null>(null)

  function open(id: TypeName) {
    typeId.value = id
    openModal()
  }

  return { isVisible, typeId, open, close }
})
