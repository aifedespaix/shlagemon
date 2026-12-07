import { describe, expect, it } from 'vitest'
import { captureLevel, formatChance } from './captureDisplay'

describe('captureDisplay', () => {
  it('picks the level of the bar from the chance', () => {
    expect(captureLevel(0)).toBe('low')
    expect(captureLevel(14.9)).toBe('low')
    expect(captureLevel(15)).toBe('mid')
    expect(captureLevel(39)).toBe('mid')
    expect(captureLevel(40)).toBe('high')
    expect(captureLevel(100)).toBe('high')
  })

  it('formats the chance with a non-breaking space before the percent sign', () => {
    expect(formatChance(22.4)).toBe('22 %')
    expect(formatChance(100)).toBe('100 %')
    expect(formatChance(-3)).toBe('0 %')
    expect(formatChance(140)).toBe('100 %')
    expect(formatChance(22)).not.toMatch(/ %/)
  })
})
