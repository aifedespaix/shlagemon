import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useGameStore } from '~/stores/game'
import { useSplotireichyStore } from '~/stores/splotireichy'
import { SPLOT_MAX_CATCHUP_DAYS, SPLOT_MAX_LEDGER, splotDailyDebit, splotDaysBetween, splotFullPrice, splotPrice } from '~/utils/splotireichy'

const DAY = 24 * 60 * 60 * 1000
const t0 = new Date(2026, 0, 10, 10).getTime()

describe('splotireichy', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('prices the first day on wins and crosses out the promo', () => {
    expect(splotPrice(5)).toBeGreaterThan(splotPrice(1))
    expect(splotPrice(50)).toBeGreaterThan(splotPrice(5))
    expect(splotFullPrice(20)).toBeGreaterThan(splotPrice(20))
  })

  it('takes 1 % of the money, at least 1, never more than owned', () => {
    expect(splotDailyDebit(0)).toBe(0)
    expect(splotDailyDebit(0.5)).toBe(0)
    expect(splotDailyDebit(30)).toBe(1)
    expect(splotDailyDebit(10_000)).toBe(100)
  })

  it('counts calendar days', () => {
    expect(splotDaysBetween('2026-01-31', '2026-02-01')).toBe(1)
    expect(splotDaysBetween('2026-01-10', '2026-01-10')).toBe(0)
    expect(splotDaysBetween('2026-01-10', '2026-01-09')).toBe(-1)
  })

  it('refuses to subscribe without enough money', () => {
    const s = useSplotireichyStore()
    expect(s.subscribe(t0)).toBe(false)
    expect(s.subscribed).toBe(false)
  })

  it('charges the price once on subscription', () => {
    const game = useGameStore()
    game.shlagidolar = 1000
    const s = useSplotireichyStore()
    const cost = s.price()
    expect(s.subscribe(t0)).toBe(true)
    expect(game.shlagidolar).toBe(1000 - cost)
    expect(s.subscribe(t0)).toBe(false)
    expect(s.ledger).toEqual([
      { day: '2026-01-10', amount: cost, kind: 'signup' },
    ])
  })

  it('takes 1 % once per calendar day, not twice the same day', () => {
    const game = useGameStore()
    game.shlagidolar = 100_000
    const s = useSplotireichyStore()
    s.subscribe(t0)
    const after = game.shlagidolar
    expect(s.settle(t0 + 3_600_000).days).toBe(0)
    expect(game.shlagidolar).toBe(after)
    const r = s.settle(t0 + DAY)
    expect(r.days).toBe(1)
    expect(r.amount).toBe(Math.floor(after * 0.01))
    expect(s.settle(t0 + DAY + 1000).days).toBe(0)
  })

  it('catches up missed days, capped', () => {
    const game = useGameStore()
    game.shlagidolar = 100_000
    const s = useSplotireichyStore()
    s.subscribe(t0)
    expect(s.settle(t0 + 3 * DAY).days).toBe(3)
    expect(s.settle(t0 + 60 * DAY).days).toBe(SPLOT_MAX_CATCHUP_DAYS)
  })

  it('does nothing when the clock goes back', () => {
    const game = useGameStore()
    game.shlagidolar = 100_000
    const s = useSplotireichyStore()
    s.subscribe(t0)
    s.settle(t0 + 2 * DAY)
    const money = game.shlagidolar
    expect(s.settle(t0)).toEqual({ days: 0, amount: 0 })
    expect(s.settle(t0 + DAY)).toEqual({ days: 0, amount: 0 })
    expect(game.shlagidolar).toBe(money)
  })

  it('never goes below zero and does nothing when not subscribed', () => {
    const game = useGameStore()
    const s = useSplotireichyStore()
    expect(s.settle(t0 + DAY).days).toBe(0)
    game.shlagidolar = 1000
    s.subscribe(t0)
    game.shlagidolar = 2
    s.settle(t0 + 5 * DAY)
    expect(game.shlagidolar).toBeGreaterThanOrEqual(0)
  })

  it('never lets the player unsubscribe, and counts the tries', () => {
    const game = useGameStore()
    game.shlagidolar = 1000
    const s = useSplotireichyStore()
    s.subscribe(t0)
    expect(s.tryUnsubscribe()).toBe(false)
    expect(s.tryUnsubscribe()).toBe(false)
    expect(s.subscribed).toBe(true)
    expect(s.unsubscribeAttempts).toBe(2)
  })

  it('keeps a bounded ledger and a clean name', () => {
    const game = useGameStore()
    game.shlagidolar = 1_000_000
    const s = useSplotireichyStore()
    s.subscribe(t0)
    for (let i = 1; i <= 30; i++)
      s.settle(t0 + i * DAY)
    expect(s.ledger.length).toBeLessThanOrEqual(SPLOT_MAX_LEDGER)
    s.rename('   Pat   rick '.repeat(5))
    expect(s.name.length).toBeLessThanOrEqual(24)
    expect(s.name).not.toMatch(/\s{2}/)
  })
})
