import { describe, expect, it } from 'vitest'
import { BAND_COUNT, clubMood, readClubMeter, toBands } from './clubMeter'

describe('clubMeter', () => {
  it('splits a spectrum into bands, lows first', () => {
    const spectrum = new Uint8Array(512)
    spectrum.fill(255, 0, 4)
    const bands = toBands(spectrum)
    expect(bands).toHaveLength(BAND_COUNT)
    expect(bands[0]).toBeGreaterThan(0.5)
    expect(bands.at(-1)).toBe(0)
  })

  it('calms down and fires up without flickering', () => {
    expect(clubMood(0.5, 'groove')).toBe('calm')
    expect(clubMood(0.7, 'calm')).toBe('calm')
    expect(clubMood(0.7, 'groove')).toBe('groove')
    expect(clubMood(0.95, 'groove')).toBe('wild')
    expect(clubMood(0.85, 'wild')).toBe('wild')
  })

  it('reads nothing while nothing plays', () => {
    expect(readClubMeter()).toBeNull()
  })
})
