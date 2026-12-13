import { describe, expect, it } from 'vitest'
import { winValue } from './breeding'
import { dojoCost, dojoDurationMs, dojoTrainingWins, dojoWinsForPoint, rarityBonusPercent, statsAtRarity } from './dojo'

describe('dojo', () => {
  it('prices a point from 2 wins at rarity 1 to 60 wins at rarity 99', () => {
    expect(dojoWinsForPoint(1)).toBeCloseTo(2)
    expect(dojoWinsForPoint(99)).toBeCloseTo(60)
  })

  it('makes every point dearer than the previous one', () => {
    for (let r = 1; r < 98; r++)
      expect(dojoWinsForPoint(r + 1)).toBeGreaterThan(dojoWinsForPoint(r))
  })

  it('sums the points and stops at rarity 100', () => {
    expect(dojoTrainingWins(10, 0)).toBe(0)
    expect(dojoTrainingWins(10, 2)).toBeCloseTo(dojoWinsForPoint(10) + dojoWinsForPoint(11))
    expect(dojoTrainingWins(99, 5)).toBeCloseTo(dojoWinsForPoint(99))
  })

  it('costs the same number of wins at any stage of the game', () => {
    const early = dojoCost(40, 10, 85) / winValue(85)
    const late = dojoCost(40, 10, 95) / winValue(95)
    expect(late).toBeCloseTo(early, 2)
    expect(dojoCost(40, 10, 95)).toBeGreaterThan(dojoCost(40, 10, 85))
  })

  it('lasts one minute per point', () => {
    expect(dojoDurationMs(12)).toBe(12 * 60_000)
  })

  it('gives the rarity multiplier as a percentage and raises every stat', () => {
    expect(rarityBonusPercent(1)).toBe(0)
    expect(rarityBonusPercent(100)).toBeCloseTo(100)
    const low = statsAtRarity(10)
    const high = statsAtRarity(60)
    expect(high.hp).toBeGreaterThan(low.hp)
    expect(high.attack).toBeGreaterThan(low.attack)
  })
})
