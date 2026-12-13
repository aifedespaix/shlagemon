import { describe, expect, it } from 'vitest'
import { floorIndexes, lootFamilies } from './lootFloor'

describe('lootFloor', () => {
  it('donne -1 sans palier connu', () => {
    const floors = floorIndexes([])
    for (const family of Object.keys(lootFamilies))
      expect(floors[family]).toBe(-1)
  })

  it('retient le plus haut palier possédé ou vendu', () => {
    expect(floorIndexes(['potion', 'super-potion']).heal).toBe(1)
    expect(floorIndexes(['potion', 'hyper-potion']).heal).toBe(2)
  })

  it('les familles sont indépendantes', () => {
    const floors = floorIndexes(['hyper-potion'])
    expect(floors.heal).toBe(2)
    expect(floors.defense).toBe(-1)
  })

  it('ignore les objets hors famille', () => {
    expect(floorIndexes(['steroides']).heal).toBe(-1)
  })
})
