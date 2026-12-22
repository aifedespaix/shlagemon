import type { OwnedEntry } from '~/composables/useWornItems'
import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { useWornItems } from '~/composables/useWornItems'
import { allItems } from '~/data/items'

export const useWearableEquipModalStore = defineStore('wearableEquipModal', () => {
  // Keep the current mobile tab when opening this modal so the secondary panel
  // and any open dialogs remain visible on mobile
  const { isVisible, open: openModal, close } = createModalStore()
  const currentMon = ref<DexShlagemon | null>(null)
  const inventory = useInventoryStore()
  const worn = useWornItems()

  /** Objets libres, puis ceux portés par un autre Shlagémon. */
  const options = computed<OwnedEntry[]>(() => [
    ...allItems
      .filter(i => i.wearable && (inventory.items[i.id] || 0) > 0)
      .map(i => ({ key: i.id, item: i, qty: inventory.items[i.id] || 0 })),
    ...worn.value.filter(e => e.holder?.id !== currentMon.value?.id),
  ])

  function open(mon: DexShlagemon) {
    currentMon.value = mon
    openModal()
  }

  function equip(itemId: string, fromId?: string) {
    if (!currentMon.value)
      return
    useItemTransferStore().request(itemId, currentMon.value.id, fromId)
    close()
  }

  return {
    isVisible,
    currentMon,
    options,
    open,
    close,
    equip,
  }
})
