import { describe, expect, it } from 'vitest'
import { hideLowerTiers } from '../src/utils/shopList'

function mk(id: string, price: number, currency?: string) {
  return ({
    id,
    type: 'heal',
    power: price,
    price,
    currency,
    category: 'actif',
  }) as any
}

describe('hideLowerTiers par monnaie', () => {
  it('garde un objet d\'une autre monnaie', () => {
    const out = hideLowerTiers([
      mk('potion', 10),
      mk('super', 50),
      mk('hyper', 5, 'shlagpur'),
    ]).map(i => i.id)
    expect(out).toEqual(['super', 'hyper'])
  })
  it('masque une version inférieure de même monnaie', () => {
    const out = hideLowerTiers([
      mk('a', 10, 'shlagpur'),
      mk('b', 20, 'shlagpur'),
    ]).map(i => i.id)
    expect(out).toEqual(['b'])
  })
})
