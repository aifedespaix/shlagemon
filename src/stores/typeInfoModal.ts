import type { TypeName } from '~/type'
import { defineStore } from 'pinia'

/**
 * Visibilité de la modale d'infos d'un type (forces, faiblesses, résistances)
 * et type affiché. Pas de changement d'onglet mobile : le combat reste visible.
 */
export const useTypeInfoModalStore = defineStore('typeInfoModal', () => {
  const { isVisible, open: openModal, close } = createModalStore()
  const typeIds = ref<TypeName[]>([])
  /** Nom (clé i18n) du Shlagémon dont on regarde les types, s'il y en a un. */
  const monName = ref<string | null>(null)
  const typeId = computed<TypeName | null>(() => typeIds.value[0] ?? null)

  function open(id: TypeName) {
    typeIds.value = [id]
    monName.value = null
    openModal()
  }

  /** Ouvre les infos de tous les types d'un Shlagémon (ex. adversaire d'un roi). */
  function openForMon(name: string, ids: readonly TypeName[]) {
    typeIds.value = [...ids]
    monName.value = name
    openModal()
  }

  return {
    isVisible,
    typeId,
    typeIds,
    monName,
    open,
    openForMon,
    close,
  }
})
