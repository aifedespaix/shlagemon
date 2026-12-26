import { describe, expect, it } from 'vitest'
import { levelUpHeard } from '../src/utils/synthSfx'

describe('son de niveau en rafale', () => {
  it('un seul son pour toute une rafale, puis de nouveau après un silence', () => {
    expect(levelUpHeard(10)).toBe(true)
    for (let i = 1; i <= 50; i++)
      expect(levelUpHeard(10 + i * 0.13)).toBe(false)
    expect(levelUpHeard(20)).toBe(true)
  })
})
