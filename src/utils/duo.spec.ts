import { describe, expect, it } from 'vitest'
import { duoMinPartnerLevel, duoRarityRange, isDuoRequired } from './duo'

describe('duo', () => {
  it('is required for kings of zones 60 and above only', () => {
    expect(isDuoRequired(59, true)).toBe(false)
    expect(isDuoRequired(60, true)).toBe(true)
    expect(isDuoRequired(90, false)).toBe(false)
  })

  it('asks for a partner within 10 levels of the king\'s strongest', () => {
    expect(duoMinPartnerLevel([61, 62, 63])).toBe(53)
    expect(duoMinPartnerLevel([])).toBe(1)
    expect(duoMinPartnerLevel([5])).toBe(1)
  })

  it('rolls duo rarity around the max wild rarity, a bit above, capped by the game ceiling', () => {
    expect(duoRarityRange(60, false)).toEqual({ min: 55, max: 70 })
    expect(duoRarityRange(95, false)).toEqual({ min: 90, max: 100 })
    expect(duoRarityRange(99, true)).toEqual({ min: 195, max: 200 })
  })
})
