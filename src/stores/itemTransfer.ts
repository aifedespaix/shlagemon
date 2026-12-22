import { defineStore } from 'pinia'
import { allItems } from '~/data/items'

/**
 * Changement de porteur d'un objet : si le seul exemplaire disponible est déjà
 * porté, on demande confirmation avant de le reprendre (voir ItemTransferModal).
 */
export const useItemTransferStore = defineStore('itemTransfer', () => {
  const dex = useShlagedexStore()
  const equipment = useEquipmentStore()
  const inventory = useInventoryStore()
  const usage = useItemUsageStore()

  const pending = ref<{ itemId: string, fromId: string, toId: string } | null>(null)
  const item = computed(() => allItems.find(i => i.id === pending.value?.itemId) ?? null)
  const from = computed(() => dex.shlagemons.find(m => m.id === pending.value?.fromId) ?? null)
  const to = computed(() => dex.shlagemons.find(m => m.id === pending.value?.toId) ?? null)
  /** Objet que le receveur tient déjà : il retournera au sac. */
  const replaced = computed(() => allItems.find(i => i.id === to.value?.heldItemId) ?? null)

  function apply(itemId: string, toId: string, fromId?: string) {
    equipment.equip(toId, itemId, fromId)
    usage.markUsed(itemId)
  }

  /**
   * Donne `itemId` à `toId`. `fromId` désigne l'exemplaire porté à reprendre ;
   * sans lui, on sert le sac d'abord.
   */
  function request(itemId: string, toId: string, fromId?: string) {
    const holder = fromId
      ?? (inventory.items[itemId]
        ? undefined
        : dex.shlagemons.find(m => m.heldItemId === itemId)?.id)
    if (holder && holder !== toId)
      pending.value = { itemId, fromId: holder, toId }
    else
      apply(itemId, toId)
  }

  function confirm() {
    if (pending.value)
      apply(pending.value.itemId, pending.value.toId, pending.value.fromId)
    pending.value = null
  }

  function cancel() {
    pending.value = null
  }

  return {
    pending,
    item,
    from,
    to,
    replaced,
    request,
    confirm,
    cancel,
  }
})
