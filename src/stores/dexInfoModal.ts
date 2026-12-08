import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'

/** PV en direct du Shlagémon affiché (le combat les suit hors de l'objet). */
export interface DexInfoLive {
  hp: number
  maxHp: number
}

/**
 * Fiche de combat : ouverte en touchant la carte d'un Shlagémon pendant un
 * combat. `own` vaut vrai pour le Shlagémon du joueur (fiche complète) et faux
 * pour un adversaire (fiche réduite).
 */
export const useDexInfoModalStore = defineStore('dexInfoModal', () => {
  const { isVisible, open: openModal, close } = createModalStore()
  const mon = ref<DexShlagemon | null>(null)
  const own = ref(false)
  const live = ref<(() => DexInfoLive) | null>(null)

  function open(target: DexShlagemon, options: { own?: boolean, live?: () => DexInfoLive } = {}) {
    mon.value = target
    own.value = options.own ?? false
    live.value = options.live ?? null
    openModal()
  }

  return {
    isVisible,
    mon,
    own,
    live,
    open,
    close,
  }
})
