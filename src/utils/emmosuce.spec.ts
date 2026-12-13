import type { Item } from '~/type/item'
import { describe, expect, it } from 'vitest'
import { buildShelf, DONATION_RATE, donationGroup, donationPoints, EMM_DISCOUNTS, hourKey, isTradable, itemRarity, levelFor } from './emmosuce'

const items: Item[] = [
  {
    id: 'a',
    name: 'a' as any,
    description: 'a' as any,
    price: 100,
  },
  {
    id: 'b',
    name: 'b' as any,
    description: 'b' as any,
    price: 5000,
  },
  {
    id: 'c',
    name: 'c' as any,
    description: 'c' as any,
    price: 50000,
  },
  {
    id: 'd',
    name: 'd' as any,
    description: 'd' as any,
    price: 500000,
  },
  {
    id: 'u',
    name: 'u' as any,
    description: 'u' as any,
    price: 10,
    unique: true,
  },
]

describe('emmosuce', () => {
  it('niveaux de cagnotte', () => {
    expect(levelFor(0)).toBe(0)
    expect(levelFor(99)).toBe(0)
    expect(levelFor(100)).toBe(1)
    expect(levelFor(5000)).toBe(4)
  })

  it('l\'étal est identique pour une même heure et ne change pas d\'objet avec le niveau', () => {
    const h = hourKey(Date.UTC(2026, 11, 13, 10))
    const a = buildShelf(h, 0, items)
    const b = buildShelf(h, 0, items)
    const c = buildShelf(h, 4, items)
    expect(a).toEqual(b)
    expect(a.map(s => s.itemId)).toEqual(c.map(s => s.itemId))
    expect(a.filter(s => s.lockedUntil === null)).toHaveLength(4)
    expect(c.filter(s => s.lockedUntil === null)).toHaveLength(8)
  })

  it('la remise reste dans la fourchette du niveau et sous 60 %', () => {
    for (let lvl = 0; lvl < 5; lvl++) {
      for (let h = 0; h < 40; h++) {
        for (const s of buildShelf(h, lvl, items)) {
          expect(s.discount).toBeGreaterThanOrEqual(EMM_DISCOUNTS[lvl][0])
          expect(s.discount).toBeLessThanOrEqual(EMM_DISCOUNTS[lvl][1])
          expect(s.discount).toBeLessThanOrEqual(60)
        }
      }
    }
  })

  it('exclut les uniques et classe les raretés', () => {
    expect(isTradable(items[4])).toBe(false)
    expect(items.slice(0, 4).map(itemRarity)).toEqual([0, 1, 2, 3])
  })

  it('un don ne vaut jamais plus que 30 % : acheter puis redonner perd', () => {
    expect(DONATION_RATE).toBeLessThan(1 - 0.6 + 0.001)
    expect(donationPoints(items[0])).toBe(1)
  })

  it('range les objets inutiles et les surplus', () => {
    const evo = {
      id: 'e',
      name: 'e' as any,
      description: 'e' as any,
      price: 25,
      currency: 'shlagidiamond',
      type: 'evolution',
    } as Item
    expect(donationGroup(evo, 3, false)).toEqual({ group: 'useless', donatable: 3 })
    expect(donationGroup(items[0], 14, true)).toEqual({ group: 'surplus', donatable: 4 })
    expect(donationGroup(items[0], 4, true).donatable).toBe(0)
  })
})
