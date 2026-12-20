import { describe, expect, it } from 'vitest'
import { COUCH_CHANNELS, COUCH_MS_PER_LEVEL, couchDurationMs, couchPosition, couchProgress, couchRemainingMs, couchStart, couchState, nextChannel, pickChannel } from './couch'
import { xpForLevel } from './dexFactory'

describe('couch', () => {
  const seat = {
    monId: 'a',
    startedAt: 1_000,
    from: 42.5,
    target: 40,
  }

  it('part de la position du Shlagémon', () => {
    expect(couchStart(42, 0)).toBe(42)
    expect(couchStart(42, xpForLevel(42) / 2)).toBeCloseTo(42.5, 2)
  })

  it('perd un niveau par minute', () => {
    expect(couchPosition(seat, 1_000)).toBeCloseTo(42.5)
    expect(couchPosition(seat, 1_000 + COUCH_MS_PER_LEVEL)).toBeCloseTo(41.5)
  })

  it('vide la barre d\'1/60 par seconde puis redescend barre pleine', () => {
    const half = couchState(seat, 1_000 + 30_000)
    expect(half.lvl).toBe(42)
    expect(half.ratio).toBeCloseTo(0)
    const next = couchState(seat, 1_000 + 31_000)
    expect(next.lvl).toBe(41)
    expect(next.ratio).toBeCloseTo(1 - 1 / 60, 2)
  })

  it('s\'arrête au niveau demandé, barre vide', () => {
    const end = couchState(seat, 1_000 + 10 * COUCH_MS_PER_LEVEL)
    expect(end).toEqual({ lvl: 40, ratio: 0, xp: 0, done: true })
    expect(couchRemainingMs(seat, 1_000 + 10 * COUCH_MS_PER_LEVEL)).toBe(0)
    expect(couchProgress(seat, 1_000 + 10 * COUCH_MS_PER_LEVEL)).toBe(1)
  })

  it('calcule le temps restant et la durée', () => {
    expect(couchRemainingMs(seat, 1_000)).toBe(2.5 * COUCH_MS_PER_LEVEL)
    expect(couchDurationMs(42.5, 40)).toBe(2.5 * COUCH_MS_PER_LEVEL)
  })

  it('ne remonte jamais en arrière si l\'horloge recule', () => {
    expect(couchPosition(seat, 0)).toBeCloseTo(42.5)
  })

  it('change de chaîne à chaque visite et en zappant', () => {
    let prev = pickChannel(() => 0)
    for (let i = 0; i < 20; i++) {
      const c = pickChannel(() => (i % 10) / 10)
      expect(c).not.toBe(prev)
      expect(COUCH_CHANNELS).toContain(c)
      prev = c
    }
    expect(nextChannel('drama')).toBe('reality')
  })
})
