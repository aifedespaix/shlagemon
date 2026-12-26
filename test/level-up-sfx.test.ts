import { describe, expect, it } from 'vitest'
import { levelUpPitch, levelUpRank } from '../src/utils/synthSfx'

describe('son de niveau en rafale', () => {
  it('une fanfare, puis des notes espacées, puis de nouveau la fanfare', () => {
    expect(levelUpRank(10)).toBe(0)
    expect(levelUpRank(10)).toBeNull()
    expect(levelUpRank(10.05)).toBeNull()
    expect(levelUpRank(10.2)).toBe(1)
    expect(levelUpRank(10.4)).toBe(2)
    expect(levelUpRank(12)).toBe(0)
  })

  it('les notes montent puis restent dans un registre borné', () => {
    expect(levelUpPitch(2)).toBeGreaterThan(levelUpPitch(1))
    const late = Array.from({ length: 30 }, (_, i) => levelUpPitch(i + 1))
    expect(Math.max(...late)).toBe(31)
  })
})
