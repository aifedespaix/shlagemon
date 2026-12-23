import { describe, expect, it } from 'vitest'
import { appeaux, GRAND_APPEAU } from '~/data/appeaux'
import { appeauRange, rollAppeauLevel } from './appeaux'

describe('appeaux', () => {
  it('covers levels 1 to 200 without gaps', () => {
    appeaux.forEach((a, i) => {
      expect(a.min).toBe(i * 20 + 1)
      expect(a.max).toBe(i * 20 + 20)
    })
  })

  it('never calls above the highest open zone', () => {
    expect(appeauRange(2, 1, 55)).toEqual({ min: 41, max: 55 })
    expect(appeauRange(4, 1, 55)).toBeNull()
    expect(appeauRange(GRAND_APPEAU, 137, 55)).toEqual({ min: 55, max: 55 })
    expect(appeauRange(null, 137, 200)).toBeNull()
  })

  it('rolls inside the range', () => {
    const range = { min: 21, max: 40 }
    expect(rollAppeauLevel(range, () => 0)).toBe(21)
    expect(rollAppeauLevel(range, () => 0.9999)).toBe(40)
  })
})
