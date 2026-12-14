import { describe, expect, it } from 'vitest'
import { rollAnomalyLevel, rollAnomalyRarity } from './anomalyEncounter'

describe('anomalyEncounter', () => {
  it('draws levels over the whole 1-200 range', () => {
    const levels = Array.from({ length: 4000 }, () => rollAnomalyLevel(120))
    expect(Math.min(...levels)).toBeLessThan(10)
    expect(Math.max(...levels)).toBeGreaterThan(190)
    expect(levels.every(l => l >= 1 && l <= 200)).toBe(true)
  })

  it('targets the player level on the focused half', () => {
    const calls = [0.9, 0.5]
    const rng = () => calls.shift() ?? 0
    // 0.9 >= share => targeted; 0.5 => middle of [110, 170]
    expect(rollAnomalyLevel(120, rng)).toBe(140)
  })

  it('never goes past 200 even for a level 200 player', () => {
    const levels = Array.from({ length: 2000 }, () => rollAnomalyLevel(200))
    expect(Math.max(...levels)).toBeLessThanOrEqual(200)
  })

  it('draws rarities uniformly between 100 and 200', () => {
    const values = Array.from({ length: 5000 }, () => rollAnomalyRarity())
    expect(Math.min(...values)).toBeGreaterThanOrEqual(100)
    expect(Math.max(...values)).toBeLessThanOrEqual(200)
    expect(Math.max(...values)).toBeGreaterThan(195)
    expect(rollAnomalyRarity(() => 0)).toBe(100)
    expect(rollAnomalyRarity(() => 0.999999)).toBe(200)
  })
})
