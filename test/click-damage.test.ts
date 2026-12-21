import { describe, expect, it } from 'vitest'
import { clickDamageRange, clickPower, rollClickDamage } from '../src/utils/clickDamage'

describe('click damage', () => {
  it('floors at 10 and follows the average level', () => {
    expect(clickDamageRange(1, 10000)).toEqual({ min: 10, max: 10 })
    expect(clickDamageRange(42.4, 10000)).toEqual({ min: 10, max: 42 })
  })
  it('caps at 5 % of the enemy max HP, never under 10', () => {
    expect(clickDamageRange(200, 1000).max).toBe(50)
    expect(clickDamageRange(200, 50).max).toBe(10)
  })
  it('rolls uniformly inside the range', () => {
    const r = { min: 10, max: 20 }
    expect(rollClickDamage(r, 0)).toBe(10)
    expect(rollClickDamage(r, 0.999)).toBe(20)
    expect(clickPower(15, r)).toBe(0.5)
    expect(clickPower(10, { min: 10, max: 10 })).toBe(0)
  })
})
