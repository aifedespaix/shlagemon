import { describe, expect, it } from 'vitest'
import { durationMinutes, formatCountdown, INCUBATOR_SLOTS } from '../src/utils/egg'

describe('egg countdown helpers', () => {
  it('formats mm:ss below one hour and h:mm:ss above', () => {
    expect(formatCountdown(0)).toBe('00:00')
    expect(formatCountdown(75)).toBe('01:15')
    expect(formatCountdown(3600)).toBe('1:00:00')
    expect(formatCountdown(3725)).toBe('1:02:05')
    expect(formatCountdown(-4)).toBe('00:00')
  })

  it('rounds durations to whole minutes, at least one', () => {
    expect(durationMinutes(60_000)).toBe(1)
    expect(durationMinutes(3_600_000)).toBe(60)
    expect(durationMinutes(10)).toBe(1)
  })

  it('exposes four incubator slots', () => {
    expect(INCUBATOR_SLOTS).toBe(4)
  })
})
