import { describe, expect, it } from 'vitest'
import { sockBonus, tierceFactor, walkieAssist } from './oddItems'

describe('oddItems', () => {
  it('la chaussette monte avec la fatigue, jusqu\'à +50 %', () => {
    expect(sockBonus(0)).toBe(1)
    expect(sockBonus(50)).toBe(1.25)
    expect(sockBonus(250)).toBe(1.5)
  })

  it('le talkie n\'appelle du renfort qu\'une fois sur cinq', () => {
    expect(walkieAssist(100, 0.1)).toBe(60)
    expect(walkieAssist(100, 0.5)).toBe(0)
  })

  it('le tiercé double ou annule', () => {
    expect(tierceFactor(0.2)).toBe(0)
    expect(tierceFactor(0.8)).toBe(2)
  })
})
