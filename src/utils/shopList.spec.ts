import type { Item } from '~/type/item'
import { describe, expect, it } from 'vitest'
import { hideLowerTiers, matchesSearch, sortShopItems } from './shopList'

function mk(id: string, extra: Partial<Item> & Record<string, unknown> = {}): Item {
  return {
    id,
    name: id as never,
    description: id as never,
    price: 1,
    currency: 'shlagidolar',
    ...extra,
  } as Item
}
const name = (i: Item) => i.id

describe('shopList', () => {
  const potion = mk('potion', {
    type: 'heal',
    power: 50,
    price: 100,
    category: 'battle',
  })
  const sup = mk('super', {
    type: 'heal',
    power: 250,
    price: 1000,
    category: 'battle',
  })
  const hyper = mk('hyper', {
    type: 'heal',
    power: 1000,
    price: 10000,
    category: 'battle',
  })
  const atk = mk('atk', {
    type: 'attack',
    power: 10,
    price: 60,
    category: 'passif',
  })
  const stone = mk('stone', { type: 'evolution', category: 'actif', price: 10 })

  it('orders families then tiers', () => {
    const out = sortShopItems([hyper, atk, potion, stone, sup], 'logical', name).map(i => i.id)
    expect(out).toEqual([
      'potion',
      'super',
      'hyper',
      'stone',
      'atk',
    ])
  })

  it('hides lower tiers only within a family', () => {
    const out = hideLowerTiers([potion, sup, hyper, atk, stone]).map(i => i.id)
    expect(out).toEqual(['hyper', 'atk', 'stone'])
  })

  it('searches ignoring accents and case', () => {
    expect(matchesSearch(mk('Élixir'), 'elix', name)).toBe(true)
    expect(matchesSearch(mk('abc'), 'zz', name)).toBe(false)
  })
})
