import { describe, expect, it } from 'vitest'
import { duoMinPartnerLevel, isDuoRequired } from './duo'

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
})
