import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'

export const useEggHatchModalStore = defineStore('eggHatchModal', () => {
  const { isVisible, open: openModal, close } = createModalStore()
  /** Shlagémons éclos à présenter (un seul, ou plusieurs après « Tout faire éclore »). */
  const mons = ref<DexShlagemon[]>([])
  const mon = computed<DexShlagemon | null>(() => mons.value[0] ?? null)

  function open(newMon: DexShlagemon) {
    openMany([newMon])
  }

  function openMany(list: DexShlagemon[]) {
    if (!list.length)
      return
    mons.value = list
    openModal()
  }

  return {
    isVisible,
    mon,
    mons,
    open,
    openMany,
    close,
  }
})
