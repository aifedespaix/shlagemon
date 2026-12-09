import type { DexShlagemon } from '~/type'
import { describe, expect, it } from 'vitest'
import { evolutionMergePreview, findOwnedEvolution } from './evolutionMerge'

function mon(p: Partial<DexShlagemon> & { baseId?: string }): DexShlagemon {
  return {
    id: 'a',
    base: { id: p.baseId ?? 'x' },
    lvl: 10,
    rarity: 1,
    isShiny: false,
    ...p,
  } as unknown as DexShlagemon
}

describe('evolutionMerge', () => {
  it('finds the owned evolution but never the evolving mon itself', () => {
    const a = mon({ id: 'a', baseId: 'x' })
    const b = mon({ id: 'b', baseId: 'y' })
    expect(findOwnedEvolution(a, 'y', [a, b])).toBe(b)
    expect(findOwnedEvolution(a, 'x', [a, b])).toBeNull()
  })

  it('keeps the best level, rarity, shiny and handles held items', () => {
    const a = mon({
      id: 'a',
      lvl: 30,
      rarity: 5,
      heldItemId: 'i1',
    })
    const b = mon({
      id: 'b',
      lvl: 20,
      rarity: 50,
      isShiny: true,
      heldItemId: 'i2',
    })
    expect(evolutionMergePreview(a, b)).toMatchObject({
      lvl: 30,
      rarity: 50,
      shiny: true,
      heldItem: 'swap',
      implants: false,
    })
    expect(evolutionMergePreview(mon({ heldItemId: 'i1' }), mon({})).heldItem).toBe('moves')
    expect(evolutionMergePreview(mon({}), mon({ heldItemId: 'i2' })).heldItem).toBe('keep')
    expect(evolutionMergePreview(mon({}), mon({})).heldItem).toBe('none')
  })
})
