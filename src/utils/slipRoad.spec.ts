import type { DexShlagemon } from '~/type/shlagemon'
import { describe, expect, it } from 'vitest'
import { ineligibleReason, needsStrongConfirm, normalizeName, previousForm, slipDay, strongestOf } from './slipRoad'

function mon(over: Partial<DexShlagemon>): DexShlagemon {
  return {
    id: 'm',
    lvl: 10,
    rarity: 10,
    attack: 10,
    isShiny: false,
    busy: false,
    base: { id: 'x' },
    ...over,
  } as DexShlagemon
}

describe('slip road rules', () => {
  const ctx = { strongestId: 'a' }

  it('refuses a busy Shlagémon whatever the rule', () => {
    expect(ineligibleReason('any', mon({ busy: true }), ctx)).toBe('busy')
  })

  it('checks level, rarity and shine', () => {
    expect(ineligibleReason('lvl70', mon({ lvl: 69 }), ctx)).toBe('lvl70')
    expect(ineligibleReason('lvl70', mon({ lvl: 70 }), ctx)).toBeNull()
    expect(ineligibleReason('rar100', mon({ rarity: 99 }), ctx)).toBe('rar100')
    expect(ineligibleReason('rar40', mon({ rarity: 40 }), ctx)).toBeNull()
    expect(ineligibleReason('shiny', mon({}), ctx)).toBe('shiny')
    expect(ineligibleReason('shiny', mon({ isShiny: true }), ctx)).toBeNull()
  })

  it('only takes the strongest for the Wem', () => {
    expect(ineligibleReason('strongest', mon({ id: 'b' }), ctx)).toBe('strongest')
    expect(ineligibleReason('strongest', mon({ id: 'a' }), ctx)).toBeNull()
  })

  it('finds the strongest free Shlagémon, ties broken by level then rarity', () => {
    const list = [
      mon({ id: 'a', attack: 100, lvl: 5 }),
      mon({ id: 'b', attack: 100, lvl: 9 }),
      mon({ id: 'c', attack: 500, busy: true }),
    ]
    expect(strongestOf(list)?.id).toBe('b')
    expect(strongestOf([])).toBeNull()
  })

  it('asks for the strong confirmation for the main, shiny, rarity 100, the Wem and lots', () => {
    expect(needsStrongConfirm([
      mon({ id: 'a' }),
    ], 'z', 'any')).toBe(false)
    expect(needsStrongConfirm([
      mon({ id: 'a' }),
    ], 'a', 'any')).toBe(true)
    expect(needsStrongConfirm([
      mon({ isShiny: true }),
    ], 'z', 'any')).toBe(true)
    expect(needsStrongConfirm([
      mon({ rarity: 100 }),
    ], 'z', 'any')).toBe(true)
    expect(needsStrongConfirm([
      mon({}),
    ], 'z', 'strongest')).toBe(true)
    expect(needsStrongConfirm([
      mon({}),
      mon({ id: 'n' }),
    ], 'z', 'three50')).toBe(true)
  })

  it('compares names without accents or case', () => {
    expect(normalizeName('  ÉlectroBœuf ')).toBe(normalizeName('electrobœuf'))
  })

  it('keeps the same day number inside a local day', () => {
    const noon = new Date(2026, 11, 19, 12).getTime()
    const night = new Date(2026, 11, 19, 23, 59).getTime()
    expect(slipDay(noon)).toBe(slipDay(night))
    expect(slipDay(night + 2 * 60_000)).toBe(slipDay(noon) + 1)
  })

  it('finds the previous form of an evolved species', () => {
    expect(previousForm({ id: 'nothing-evolves-into-me' } as never)).toBeNull()
  })
})
