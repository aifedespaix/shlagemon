import { describe, expect, it } from 'vitest'
import {
  BASE_CRIT_CHANCE,
  IMPLANT_BASE_COST,
  implantBatchCost,
  implantCost,
  implantCritChance,
  implantStatPercent,
  implantTotal,
  MAX_CRIT_CHANCE,
  maxAffordable,
  mergeImplants,
  winsToAfford,
} from './implants'

describe('implants', () => {
  it('starts at about one zone-99 win and grows 15% per level', () => {
    expect(implantCost(0)).toBe(IMPLANT_BASE_COST)
    expect(implantCost(1)).toBe(1_150_000)
    expect(implantCost(10)).toBeGreaterThan(4_000_000)
    expect(implantCost(50)).toBeGreaterThan(1_000_000_000)
  })

  it('sums batches and finds what a budget affords', () => {
    expect(implantBatchCost(0, 2)).toBe(implantCost(0) + implantCost(1))
    expect(maxAffordable(0, 0)).toEqual({ count: 0, cost: 0 })
    const budget = implantBatchCost(3, 5) + 1
    expect(maxAffordable(3, budget)).toEqual({ count: 5, cost: budget - 1 })
  })

  it('caps batches for absurd budgets', () => {
    expect(maxAffordable(0, Number.MAX_VALUE).count).toBeLessThanOrEqual(1000)
  })

  it('gives linear stat bonuses', () => {
    expect(implantStatPercent(undefined)).toBe(0)
    expect(implantStatPercent(10)).toBe(30)
  })

  it('raises crit chance toward the cap without reaching it', () => {
    expect(implantCritChance(0)).toBeCloseTo(BASE_CRIT_CHANCE)
    expect(implantCritChance(10)).toBeGreaterThan(implantCritChance(5))
    expect(implantCritChance(1000)).toBeLessThanOrEqual(MAX_CRIT_CHANCE)
  })

  it('merges by keeping the best level of each implant', () => {
    expect(mergeImplants(undefined, undefined)).toBeUndefined()
    expect(mergeImplants({ attack: 3, crit: 1 }, { attack: 1, defense: 2 }))
      .toEqual({ attack: 3, defense: 2, crit: 1 })
    expect(implantTotal({ attack: 3, defense: 2 })).toBe(5)
  })

  it('converts a price into wins in the best wild zone', () => {
    expect(winsToAfford(2 ** 20, 100)).toBe(1)
    expect(winsToAfford(10 * 2 ** 20, 100)).toBe(10)
  })
})
