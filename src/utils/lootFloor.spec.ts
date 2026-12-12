import type { LootGift } from '~/type/lootbox'
import { describe, expect, it } from 'vitest'
import { applyLootFloor, floorIndexes } from './lootFloor'

function gift(id: string): LootGift {
  return {
    kind: 'item',
    id: id as never,
    qty: 2,
    rarity: 0,
  }
}

describe('lootFloor', () => {
  it('ne change rien sans palier connu', () => {
    const floors = floorIndexes([])
    expect(applyLootFloor(gift('potion'), floors)).toEqual(gift('potion'))
  })

  it('remonte une petite potion au palier possédé ou vendu', () => {
    const floors = floorIndexes(['potion', 'super-potion'])
    expect(applyLootFloor(gift('potion'), floors).kind === 'item' && (applyLootFloor(gift('potion'), floors) as { id: string }).id).toBe('super-potion')
    expect(applyLootFloor(gift('hyper-potion'), floors)).toEqual(gift('hyper-potion'))
  })

  it('garde la quantité et la rareté', () => {
    const out = applyLootFloor(gift('shlageball'), floorIndexes(['hyper-shlageball']))
    expect(out).toEqual({
      kind: 'item',
      id: 'super-shlageball',
      qty: 2,
      rarity: 0,
    })
  })

  it('les familles sont indépendantes', () => {
    const floors = floorIndexes(['hyper-potion'])
    expect((applyLootFloor(gift('defense-potion'), floors) as { id: string }).id).toBe('defense-potion')
  })

  it('ignore l\'argent et les objets hors famille', () => {
    const floors = floorIndexes(['hyper-potion', 'hyper-shlageball'])
    const money: LootGift = {
      kind: 'currency',
      currency: 'shlagidolar',
      qty: 5,
      rarity: 0,
    }
    expect(applyLootFloor(money, floors)).toBe(money)
    expect(applyLootFloor(gift('steroides'), floors)).toEqual(gift('steroides'))
  })
})
