import { describe, expect, it } from 'vitest'
import { BREEDING_REFERENCE_WILD_LEVEL, breedingCost, breedingWins, winValue } from './breeding'

describe('breeding', () => {
  it('prices an egg in wins, from 5 at rarity 1 to 600 at rarity 100', () => {
    expect(breedingWins(1)).toBe(5)
    expect(breedingWins(100)).toBe(600)
    expect(breedingWins(500)).toBe(600)
    expect(breedingWins(-3)).toBe(5)
  })

  it('grows with rarity', () => {
    for (let r = 1; r < 100; r++)
      expect(breedingWins(r + 1)).toBeGreaterThanOrEqual(breedingWins(r))
  })

  it('turns wins into money with the best wild zone unlocked', () => {
    expect(winValue(65)).toBe(2 ** 13)
    expect(breedingCost(1, 65)).toBe(5 * 2 ** 13)
    expect(breedingCost(50)).toBe(breedingCost(50, BREEDING_REFERENCE_WILD_LEVEL))
    expect(breedingCost(50, 95)).toBe(breedingWins(50) * 2 ** 19)
  })
})
