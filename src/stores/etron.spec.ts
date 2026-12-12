import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { ETRON_DECISIONS } from '~/data/etronDecisions'
import { ETRON_EVENTS } from '~/data/etronEvents'
import { ETRC_STEP_MS, proceedsFor } from '~/utils/etronCoin'
import { useEtronStore } from './etron'

const game = reactive({
  shlagidolar: 100_000,
  addShlagidolar(amount: number) {
    game.shlagidolar += amount
  },
})
const legacy = reactive({ etronInvested: 0 })
vi.mock('~/stores/game', () => ({
  useGameStore: () => game,
}))
vi.mock('~/stores/wildLevel', () => ({
  useWildLevelStore: () => ({ highestWildLevel: 10 }),
}))
vi.mock('~/stores/pcGames', () => ({
  usePcGamesStore: () => legacy,
}))

describe('étron market store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    game.shlagidolar = 100_000
    legacy.etronInvested = 0
    vi.stubGlobal('useGameStore', () => game)
    vi.stubGlobal('useWildLevelStore', () => ({ highestWildLevel: 10 }))
    vi.stubGlobal('usePcGamesStore', () => legacy)
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 9, 12))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('makes up a month of history on the first visit', () => {
    const market = useEtronStore()
    market.sync()
    expect(market.minutes.length).toBe(120)
    expect(market.fiveMinutes.length).toBe(576)
    expect(market.hours.length).toBe(744)
    expect(market.events.length).toBeGreaterThan(0)
    expect(market.decisions).toHaveLength(0)
  })

  it('catches up the time away, at most a day', () => {
    const market = useEtronStore()
    market.sync()
    const at = market.at
    vi.setSystemTime(Date.now() + 5 * ETRC_STEP_MS)
    market.sync()
    expect(market.at).toBe(at + 5 * ETRC_STEP_MS)
  })

  it('buys whole shares and tracks the average price', () => {
    const market = useEtronStore()
    market.sync()
    const price = market.price
    expect(market.buy(10)).toBe(true)
    expect(market.shares).toBe(10)
    expect(market.average).toBeCloseTo(price, 1)
    expect(game.shlagidolar).toBeLessThan(100_000 - 10 * price + 1)
    expect(market.buy(0)).toBe(false)
  })

  it('refuses a purchase the player cannot pay', () => {
    const market = useEtronStore()
    market.sync()
    game.shlagidolar = 10
    expect(market.buy(1)).toBe(false)
    expect(market.shares).toBe(0)
  })

  it('sells with the fee on the sale only', () => {
    const market = useEtronStore()
    market.sync()
    market.buy(10)
    const before = game.shlagidolar
    const price = market.price
    const received = market.sell(4)
    expect(received).toBe(proceedsFor(4, price))
    expect(game.shlagidolar).toBe(before + received)
    expect(market.shares).toBe(6)
    market.sell(100)
    expect(market.shares).toBe(0)
    expect(market.average).toBe(0)
  })

  it('refunds the tokens of the old market once', () => {
    legacy.etronInvested = 500
    const market = useEtronStore()
    market.sync()
    expect(game.shlagidolar).toBe(100_500)
    expect(legacy.etronInvested).toBe(0)
  })

  it('answers a decision once and applies its outcome', () => {
    const market = useEtronStore()
    market.sync()
    const def = ETRON_DECISIONS.find(d => d.id === 'welcome-gift')!
    market.decisions = [
      {
        id: def.id,
        at: Date.now(),
      },
    ]
    const answer = market.answer(def.id, 0)
    expect(answer?.shares).toBe(3)
    expect(market.shares).toBe(3)
    expect(market.decisions[0]!.choice).toBe(0)
    expect(market.answer(def.id, 0)).toBeUndefined()
  })

  it('starts a market event from a choice', () => {
    const market = useEtronStore()
    market.sync()
    const count = market.events.length
    market.decisions = [
      {
        id: 'tip',
        at: Date.now(),
      },
    ]
    vi.spyOn(Math, 'random').mockReturnValue(0.1)
    market.answer('tip', 0)
    expect(market.events.length).toBe(Math.min(count + 1, 40))
    expect(market.events.at(-1)!.sign).toBe(1)
  })

  it('has 50 events and valid decisions', () => {
    expect(ETRON_EVENTS).toHaveLength(50)
    expect(ETRON_DECISIONS.length).toBeGreaterThanOrEqual(30)
    for (const d of ETRON_DECISIONS) {
      expect(d.choices.length).toBeGreaterThanOrEqual(2)
      if (d.channel === 'mail')
        expect(d.subject && d.address).toBeTruthy()
    }
  })

  it('starts an event when the player triggers one, weaker than a news', () => {
    const market = useEtronStore()
    market.sync()
    const before = market.events.length
    const event = market.notify({ type: 'achievement' })
    expect(event?.source).toBe('action')
    expect(event?.sign).toBe(1)
    expect(event?.cause).toBe('data.etronTriggers.achievement.cause')
    expect(market.events.length).toBeGreaterThan(before - 1)
    // Tier 1 news is 4 % ±15 %; actions count for 75 % of it.
    expect(Math.expm1(event!.total)).toBeLessThanOrEqual(0.04 * 1.15 * 0.75 + 1e-9)
    expect(market.activity.sleeps.achievement).toBeGreaterThan(Date.now())
    // It sleeps afterwards.
    expect(market.notify({ type: 'achievement' })).toBeUndefined()
  })

  it('keeps the shares and the money in line with a free quantity', () => {
    const market = useEtronStore()
    market.sync()
    const cash = game.shlagidolar
    expect(market.buy(400)).toBe(true)
    expect(market.shares).toBe(400)
    expect(game.shlagidolar).toBeLessThan(cash)
    expect(market.buy(10_000_000)).toBe(false)
    expect(market.sell(400)).toBeGreaterThan(0)
    expect(market.shares).toBe(0)
  })

  it('plays the events of the hours on the dot', () => {
    const market = useEtronStore()
    market.sync()
    const hours = market.events.filter(e => e.source === 'hour')
    expect(hours.length).toBeGreaterThan(0)
    expect(hours.every(e => e.key.startsWith('data.etronTriggers.hours.'))).toBe(true)
  })
})
