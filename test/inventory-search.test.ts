import { describe, expect, it } from 'vitest'
import { filterBySearchIndex, normalize } from '../src/utils/shopList'

const entries = [
  {
    item: { id: 'a', name: 'Potion Élixir' },
    qty: 1,
  },
  {
    item: { id: 'b', name: 'Ball' },
    qty: 2,
  },
  {
    item: { id: 'c', name: 'Pierre' },
    qty: 1,
  },
] as any[]
const index = new Map(entries.map(e => [
  e.item.id,
  normalize(e.item.name),
]))

describe('inventory search', () => {
  it('ignore accents and case', () => {
    expect(filterBySearchIndex(entries, 'ELIXIR', index).map(e => e.item.id)).toEqual(['a'])
  })
  it('returns everything for an empty query', () => {
    expect(filterBySearchIndex(entries, '  ', index)).toHaveLength(3)
  })
  it('returns nothing when no match', () => {
    expect(filterBySearchIndex(entries, 'zzz', index)).toEqual([])
  })
})
