import { describe, expect, it } from 'vitest'
import {
  emptyActivity,
  ETRC_ACTION_MAX_BULLISH_PER_HOUR,
  ETRC_ACTION_MAX_PER_HOUR,
  ETRON_HOURS,
  ETRON_TRIGGERS,
  hourOfDay,
  localHourIndex,
  registerSignal,
  sleepLeft,
} from './etronTriggers'

const MIN = 60_000

function wins(state: ReturnType<typeof emptyActivity>, species: string[], start: number, every = 1000) {
  const fired = []
  species.forEach((s, i) => {
    const f = registerSignal(state, { type: 'win', species: s }, start + i * every)
    if (f)
      fired.push(f)
  })
  return fired
}

describe('étron triggers', () => {
  it('fires a scarcity when the same species is killed often', () => {
    const state = emptyActivity()
    const fired = wins(state, Array.from({ length: 30 }).fill('caillouteux'), 0, 1000)
    const scarcity = fired.find(f => f.def.id === 'scarcity')
    expect(scarcity?.species).toBe('caillouteux')
    expect(scarcity?.def.sign).toBe(1)
  })

  it('counts each species apart', () => {
    const state = emptyActivity()
    const species = Array.from({ length: 40 }, (_, i) => i % 2
      ? 'a'
      : 'b')
    expect(wins(state, species, 0).find(f => f.def.id === 'scarcity')).toBeUndefined()
  })

  it('fires a small success after ten kills in a few minutes', () => {
    const state = emptyActivity()
    const fired = wins(state, Array.from({ length: 10 }, (_, i) => `s${i}`), 0, 5000)
    expect(fired.map(f => f.def.id)).toEqual(['tenKills'])
  })

  it('does not fire when the kills are too spread out', () => {
    const state = emptyActivity()
    expect(wins(state, Array.from({ length: 10 }, (_, i) => `s${i}`), 0, MIN)).toHaveLength(0)
  })

  it('sleeps after firing, then fires again', () => {
    const state = emptyActivity()
    expect(wins(state, Array.from({ length: 10 }, (_, i) => `s${i}`), 0, 1000)).toHaveLength(1)
    expect(sleepLeft(state, 'tenKills', 20_000)).toBeGreaterThan(40 * MIN)
    expect(wins(state, Array.from({ length: 10 }, (_, i) => `t${i}`), 60_000, 1000)).toHaveLength(0)
    const later = 50 * MIN
    expect(wins(state, Array.from({ length: 10 }, (_, i) => `u${i}`), later, 1000)).toHaveLength(1)
  })

  it('only counts shiny captures for the shiny trigger', () => {
    const state = emptyActivity()
    expect(registerSignal(state, { type: 'capture', shiny: false }, 0)).toBeNull()
    expect(registerSignal(state, { type: 'capture', shiny: true }, 1000)?.def.id).toBe('shiny')
  })

  it('caps the events of the player per hour, and the bullish ones', () => {
    const state = emptyActivity()
    const ids: string[] = []
    const signals = [
      { type: 'achievement' }, // up
      { type: 'minigame' }, // up
      { type: 'king' }, // up: over the bullish cap
      { type: 'item' },
    ] as const
    signals.forEach((signal, i) => {
      const f = registerSignal(state, signal, i * 1000)
      if (f)
        ids.push(f.def.id)
    })
    expect(ids).toEqual(['achievement', 'jackpot'])
    expect(ETRC_ACTION_MAX_BULLISH_PER_HOUR).toBeLessThan(ETRC_ACTION_MAX_PER_HOUR)
    // A bearish one still passes under the global cap.
    const bear = registerSignal(state, { type: 'bar' }, 5000)
    expect(bear).toBeNull()
    registerSignal(state, { type: 'bar' }, 6000)
    // After an hour the bullish cap resets.
    expect(registerSignal(state, { type: 'king' }, 70 * MIN)?.def.id).toBe('king')
  })

  it('has a unique id for every trigger and hour', () => {
    const ids = ETRON_TRIGGERS.map(t => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    const hours = ETRON_HOURS.map(h => h[0])
    expect(new Set(hours).size).toBe(hours.length)
    expect(ETRON_TRIGGERS.some(t => t.sign > 0)).toBe(true)
    expect(ETRON_TRIGGERS.some(t => t.sign < 0)).toBe(true)
  })

  it('finds the local hour of a time', () => {
    const noon = Date.UTC(2026, 11, 12, 12, 0, 0)
    expect(hourOfDay(localHourIndex(noon, 0))).toBe(12)
    expect(hourOfDay(localHourIndex(noon, -60))).toBe(13)
    expect(localHourIndex(noon + 59 * MIN, 0)).toBe(localHourIndex(noon, 0))
    expect(localHourIndex(noon + 60 * MIN, 0)).toBe(localHourIndex(noon, 0) + 1)
  })
})
