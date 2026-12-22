import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { keepBestTiers } from '../src/composables/useWornItems'
import { attackPotion, fabulousPotion, hyperPotion } from '../src/data/items'
import { attackAmulet, attackRing } from '../src/data/items/wearables/attackRing'
import { pikachiant } from '../src/data/shlagemons/15-20/pikachiant'
import { useEquipmentStore } from '../src/stores/equipment'
import { useInventoryStore } from '../src/stores/inventory'
import { useItemTransferStore } from '../src/stores/itemTransfer'
import { useShlagedexStore } from '../src/stores/shlagedex'

function setup() {
  setActivePinia(createPinia())
  const dex = useShlagedexStore()
  const inventory = useInventoryStore()
  const equipment = useEquipmentStore()
  const transfer = useItemTransferStore()
  dex.createShlagemon(pikachiant)
  dex.createShlagemon(pikachiant)
  return {
    dex,
    inventory,
    equipment,
    transfer,
    a: dex.shlagemons[0],
    b: dex.shlagemons[1],
  }
}

describe('item transfer', () => {
  it('asks before taking a held item, then moves it and returns the replaced one', () => {
    const { inventory, equipment, transfer, a, b } = setup()
    inventory.add(attackRing.id)
    inventory.add(attackAmulet.id)
    equipment.equip(a.id, attackRing.id)
    equipment.equip(b.id, attackAmulet.id)

    transfer.request(attackRing.id, b.id, a.id)
    expect(a.heldItemId).toBe(attackRing.id)
    transfer.confirm()

    expect(a.heldItemId).toBeNull()
    expect(b.heldItemId).toBe(attackRing.id)
    expect(inventory.items[attackAmulet.id]).toBe(1)
    expect(inventory.items[attackRing.id]).toBeUndefined()
    expect(equipment.getHolder(attackRing.id)).toBe(b.id)
  })

  it('serves the bag copy first without stripping the holder', () => {
    const { inventory, equipment, transfer, a, b } = setup()
    inventory.add(attackRing.id, 2)
    equipment.equip(a.id, attackRing.id)

    transfer.request(attackRing.id, b.id)

    expect(transfer.pending).toBeNull()
    expect(a.heldItemId).toBe(attackRing.id)
    expect(b.heldItemId).toBe(attackRing.id)
    expect(inventory.items[attackRing.id]).toBeUndefined()
  })

  it('keeps the best tier of each family and category', () => {
    const entries = [
      attackRing,
      attackAmulet,
      attackPotion,
      hyperPotion,
      fabulousPotion,
    ].map(item => ({ item }))
    expect(keepBestTiers(entries).map(e => e.item.id)).toEqual(
      [
        attackAmulet.id,
        attackPotion.id,
        hyperPotion.id,
        fabulousPotion.id,
      ],
    )
  })
})
