import { describe, expect, it } from 'vitest'
import { fachHourRemainingMs, fachHourType } from './fachHour'

describe('fachHour', () => {
  it('garde le même type pendant une heure et change à l\'heure pleine', () => {
    const t0 = Date.UTC(2026, 11, 19, 8, 0, 0)
    expect(fachHourType(t0)).toBe(fachHourType(t0 + 3_599_000))
    expect(fachHourType(t0)).not.toBe(fachHourType(t0 + 3_600_000))
  })

  it('compte le temps restant', () => {
    const t0 = Date.UTC(2026, 11, 19, 8, 15, 0)
    expect(fachHourRemainingMs(t0)).toBe(45 * 60_000)
  })
})
