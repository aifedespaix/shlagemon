import { describe, expect, it } from 'vitest'
import { boostedTypesAt, isNightAt, WEATHER_SLOT_MS, WEATHER_TYPES, weatherAt, weatherRemainingMs } from '../src/utils/weather'

const noon = new Date(2026, 11, 23, 12).getTime()
const midnight = new Date(2026, 11, 23, 0).getTime()

describe('weather', () => {
  it('keeps the same weather for a whole slot', () => {
    const start = Math.floor(noon / WEATHER_SLOT_MS) * WEATHER_SLOT_MS
    expect(weatherAt(start)).toBe(weatherAt(start + WEATHER_SLOT_MS - 1))
    expect(weatherRemainingMs(start)).toBe(WEATHER_SLOT_MS)
  })

  it('gives every weather its share over time', () => {
    const seen = new Set(Array.from({ length: 200 }, (_, i) => weatherAt(i * WEATHER_SLOT_MS)))
    expect(seen.size).toBe(Object.keys(WEATHER_TYPES).length)
  })

  it('adds the night types to the weather ones', () => {
    expect(isNightAt(noon)).toBe(false)
    expect(isNightAt(midnight)).toBe(true)
    expect(boostedTypesAt(noon)).toEqual(WEATHER_TYPES[weatherAt(noon)])
    expect(boostedTypesAt(midnight)).toEqual([
      ...WEATHER_TYPES[weatherAt(midnight)],
      'psy',
      'darksasuke',
    ])
  })
})
