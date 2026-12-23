import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { festivals } from '../src/data/festivals'
import { allItems } from '../src/data/items'
import { useInventoryStore } from '../src/stores/inventory'
import { useLootBoxStore } from '../src/stores/lootBox'
import { itemPerk } from '../src/utils/itemPerks'

describe('objets exclusifs de fête', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('chaque fête a son objet, unique, portable et sans prix', () => {
    const ids = festivals.map(f => f.reward)
    expect(new Set(ids).size).toBe(festivals.length)
    for (const id of ids) {
      const item = allItems.find(i => i.id === id)
      expect(item).toMatchObject({ unique: true, wearable: true })
      expect(item).not.toHaveProperty('price')
      expect(Object.keys((item as { perks?: object }).perks ?? {}).length).toBeGreaterThan(0)
    }
    expect(itemPerk('wine-cubi', 'defense')).toBe(-15)
  })

  it('le coffre donne l\'objet une seule fois', () => {
    const lootBox = useLootBoxStore()
    const inventory = useInventoryStore()
    for (const year of [2026, 2027]) {
      const id = lootBox.grant('legendary', 'event', `festival:noel:${year}:chest`, true, 'noel')!
      lootBox.open(id)
    }
    expect(inventory.items['xmas-sweater']).toBe(1)
  })
})
