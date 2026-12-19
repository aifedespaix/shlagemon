import { describe, expect, it } from 'vitest'
import { ULTRA_BASE_CHANCE, ultraChance } from './ultra'

describe('ultraChance', () => {
  it('part de 0,25 % et grimpe à chaque palier', () => {
    expect(ultraChance(0)).toBe(ULTRA_BASE_CHANCE)
    expect(ultraChance(4)).toBeCloseTo(0.0125, 6)
  })
})
