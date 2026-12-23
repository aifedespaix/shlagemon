import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { multiExp } from '~/data/items'
import { itemPerk } from '~/utils/itemPerks'

export const useEquipmentStore = defineStore('equipment', () => {
  const holders = ref<Record<string, string | null>>({})
  const dex = useShlagedexStore()
  const inventory = useInventoryStore()

  const vitalityIds = ['vitality-ring', 'advanced-vitality-ring', 'vitality-amulet']
  function isVitalityItem(id: string) {
    return vitalityIds.includes(id) || itemPerk(id, 'vitality') > 0
  }

  /** Ramène les PV dans la limite après le retrait d'un objet de vitalité. */
  function clampHp(mon: DexShlagemon, itemId: string) {
    if (isVitalityItem(itemId))
      mon.hpCurrent = Math.min(mon.hpCurrent, dex.maxHp(mon))
  }

  /**
   * Equip an item to a Shlagémon.
   *
   * The copy comes from the bag when there is one. It is taken back from another
   * Shlagémon when `fromId` names one, or when the bag holds none.
   *
   * The equipped Shlagémon becomes the active one unless the item is the
   * Multi Exp, which is a passive team item and should not change the active
   * selection.
   */
  function equip(monId: string, itemId: string, fromId?: string) {
    const mon = dex.shlagemons.find(m => m.id === monId)
    if (!mon || mon.heldItemId === itemId)
      return
    const donor = fromId
      ? dex.shlagemons.find(m => m.id === fromId && m.heldItemId === itemId)
      : inventory.items[itemId]
        ? undefined
        : dex.shlagemons.find(m => m.heldItemId === itemId)
    if (mon.heldItemId)
      unequip(monId)
    if (donor) {
      donor.heldItemId = null
      clampHp(donor, itemId)
    }
    else {
      inventory.remove(itemId)
    }
    mon.heldItemId = itemId
    holders.value[itemId] = monId
    if (isVitalityItem(itemId))
      mon.hpCurrent = dex.maxHp(mon)

    const shouldSelectActive = itemId !== multiExp.id
    if (shouldSelectActive)
      dex.setActiveShlagemon(mon)
  }

  function unequip(monId: string) {
    const mon = dex.shlagemons.find(m => m.id === monId)
    if (!mon || !mon.heldItemId)
      return
    const itemId = mon.heldItemId
    mon.heldItemId = null
    holders.value[itemId] = dex.shlagemons.find(m => m.heldItemId === itemId)?.id ?? null
    inventory.add(itemId)
    clampHp(mon, itemId)
  }

  function unequipItem(itemId: string) {
    const holderId = getHolder(itemId)
    if (holderId)
      unequip(holderId)
  }

  function getHolder(itemId: string) {
    return holders.value[itemId] || null
  }

  function reset() {
    holders.value = {}
    for (const mon of dex.shlagemons) {
      if (mon.heldItemId) {
        if (isVitalityItem(mon.heldItemId)) {
          const max = dex.maxHp(mon)
          if (mon.hpCurrent > max)
            mon.hpCurrent = max
        }
        mon.heldItemId = null
      }
    }
  }

  return {
    holders,
    equip,
    unequip,
    unequipItem,
    getHolder,
    reset,
  }
}, {
  persist: true,
})
