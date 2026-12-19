import type { DexInfoLive } from '~/stores/dexInfoModal'
import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'

export const useDexDetailModalStore = defineStore('dexDetailModal', () => {
  // Keep the current mobile tab so opening the modal doesn't hide
  // the secondary panel on small screens
  const { isVisible, open: openModal, close } = createModalStore()
  const mon = ref<DexShlagemon | null>(null)

  /** Ouverte depuis un combat : PV en direct, aucune action qui perturberait le combat. */
  const inFight = ref(false)
  const live = ref<(() => DexInfoLive) | null>(null)

  function open(target: DexShlagemon, options: { fight?: boolean, live?: () => DexInfoLive } = {}) {
    mon.value = target
    inFight.value = options.fight ?? false
    live.value = options.live ?? null
    const dex = useShlagedexStore()
    dex.markSeen(target)
    openModal()
  }

  return {
    isVisible,
    mon,
    inFight,
    live,
    open,
    close,
  }
})
