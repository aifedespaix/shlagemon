import { describe, expect, it } from 'vitest'
import { bjPayout, handValue, isNatural, settle } from './blackjack'
import { BOX_CAPS, chipsFor, dailyCourse, dollarsForChips, FEE_BUY, RATE_OUT } from './economy'
import { betMultiplier, ROULETTE_RTP, roulettePayout, WHEEL_ORDER } from './roulette'
import { slotPayout, slotRtp } from './slots'

describe('casino economy', () => {
  it('un aller-retour sans jouer rend moins de 85 % de la mise', () => {
    const level = 60
    const dollars = 1_000_000
    const chips = chipsFor('shlagidolar', dollars, level, '2026-12-13')
    const back = dollarsForChips(chips, level)
    expect(back / dollars).toBeLessThan((1 - FEE_BUY) * RATE_OUT + 0.01)
    expect(back).toBeLessThan(dollars)
  })

  it('le cours du jour reste dans ±10 %', () => {
    for (let d = 1; d < 60; d++) {
      const c = dailyCourse('shlagidiamond', `2026-12-${String(d % 28 + 1).padStart(2, '0')}`)
      expect(c).toBeGreaterThanOrEqual(0.9)
      expect(c).toBeLessThanOrEqual(1.1)
    }
    expect(dailyCourse('shlagidolar', '2026-12-13')).toBe(1)
  })

  it('3 boîtes par jour au plus', () => {
    expect(BOX_CAPS.normal + BOX_CAPS.rare + BOX_CAPS.epic).toBeGreaterThanOrEqual(3)
  })
})

describe('roulette', () => {
  it('a 38 cases, 0 et 00 compris', () => {
    expect(new Set(WHEEL_ORDER).size).toBe(38)
  })
  it('paie 36 fois un plein, 2 fois une chance simple', () => {
    expect(roulettePayout({ n17: 10 }, '17')).toBe(360)
    expect(roulettePayout({ red: 10 }, '1')).toBe(20)
    expect(roulettePayout({ red: 10, black: 10 }, '0')).toBe(0)
    expect(roulettePayout({ d2: 10 }, '14')).toBe(30)
  })
  it('rend 36/38 en moyenne sur tout paris', () => {
    const keys = ['n7', 'd1', 'red', 'even', 'low'] as const
    for (const k of keys) {
      const total = WHEEL_ORDER.reduce((s, p) => s + roulettePayout({ [k]: 1 }, p), 0)
      expect(total / 38).toBeCloseTo(ROULETTE_RTP, 5)
    }
    expect(betMultiplier('odd')).toBe(2)
  })
})

describe('machines à sous', () => {
  it('rend environ 92,6 %', () => {
    expect(slotRtp()).toBeGreaterThan(0.9)
    expect(slotRtp()).toBeLessThan(0.95)
  })
  it('paie trois identiques et rembourse deux bières', () => {
    expect(slotPayout(['seven', 'seven', 'seven'], 10)).toBe(2500)
    expect(slotPayout(['beer', 'beer', 'poop'], 10)).toBe(10)
    expect(slotPayout(['poop', 'poop', 'beer'], 10)).toBe(0)
  })
})

describe('blackjack', () => {
  it('compte l\'as souple', () => {
    expect(handValue([1, 6])).toEqual({ total: 17, soft: true })
    expect(handValue([1, 6, 10])).toEqual({ total: 17, soft: false })
    expect(isNatural([1, 10])).toBe(true)
    expect(isNatural([5, 6, 10])).toBe(false)
  })
  it('règles maison : 22 du croupier = égalité, blackjack 6 pour 5', () => {
    expect(settle([10, 8], [10, 6, 6])).toBe('push')
    expect(settle([10, 8], [10, 6, 10])).toBe('win')
    expect(settle([1, 10], [10, 7])).toBe('blackjack')
    expect(settle([1, 10], [1, 10])).toBe('push')
    expect(settle([10, 6, 10], [10, 7])).toBe('bust')
    expect(bjPayout('blackjack', 10)).toBe(22)
    expect(bjPayout('win', 10)).toBe(20)
    expect(bjPayout('push', 10)).toBe(10)
  })
})
