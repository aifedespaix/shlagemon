import { describe, expect, it } from 'vitest'
import {
  averageAfter,
  checkOrder,
  costFor,
  createEvent,
  ETRC_FEE,
  ETRC_LAUNCH_PRICE,
  ETRC_MAX_PRICE,
  ETRC_MAX_QUANTITY,
  ETRC_MIN_PRICE,
  ETRC_STEP_MS,
  eventPhase,
  eventTarget,
  markersFor,
  maxShares,
  nextPrice,
  parseQuantity,
  pickEvent,
  proceedsFor,
  seriesFor,
} from './etronCoin'

/** A source whose normal draw is exactly zero: the noise-free market. */
function quiet() {
  let n = 0
  return () => n++ % 2 === 0
    ? 0.5
    : 0.25
}

function seeded(seed = 1) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

describe('étron coin', () => {
  it('has no drift: holding for an hour is a fair bet before the fee', () => {
    const random = seeded(42)
    let total = 0
    const runs = 300
    for (let run = 0; run < runs; run++) {
      let price = ETRC_LAUNCH_PRICE
      for (let i = 0; i < 360; i++)
        price = nextPrice(price, i * ETRC_STEP_MS, [], random)
      total += price
    }
    expect(total / runs).toBeGreaterThan(ETRC_LAUNCH_PRICE * 0.97)
    expect(total / runs).toBeLessThan(ETRC_LAUNCH_PRICE * 1.03)
  })

  it('keeps the price inside its bounds', () => {
    expect(nextPrice(ETRC_MIN_PRICE, 0, [], () => 0.0000001)).toBeGreaterThanOrEqual(ETRC_MIN_PRICE)
    expect(nextPrice(ETRC_MAX_PRICE, 0, [], () => 0.9999)).toBeLessThanOrEqual(ETRC_MAX_PRICE)
  })

  it('pushes the price up while a good event runs, and only then', () => {
    const calm = quiet()
    const event = createEvent({ key: 'k', sign: 1, tier: 3 }, 0, () => 0.5)
    expect(eventPhase(event, 0)).toBe('announced')
    expect(eventPhase(event, event.start)).toBe('running')
    expect(eventPhase(event, event.end)).toBe('done')
    let price = ETRC_LAUNCH_PRICE
    for (let at = event.start; at < event.end; at += ETRC_STEP_MS)
      price = nextPrice(price, at, [event], calm)
    expect(price / ETRC_LAUNCH_PRICE - 1).toBeGreaterThan(eventTarget(event) * 0.8)
    const after = nextPrice(price, event.end, [event], calm)
    expect(Math.abs(after / price - 1)).toBeLessThan(0.01)
  })

  it('pushes the price down with a bad event', () => {
    const calm = quiet()
    const event = createEvent({ key: 'k', sign: -1, tier: 2 }, 0, () => 0.5)
    let price = ETRC_LAUNCH_PRICE
    for (let at = event.start; at < event.end; at += ETRC_STEP_MS)
      price = nextPrice(price, at, [event], calm)
    expect(price).toBeLessThan(ETRC_LAUNCH_PRICE * 0.93)
  })

  it('picks bad news when the price is high and good news when it is low', () => {
    const random = seeded(7)
    let ups = 0
    for (let i = 0; i < 200; i++) {
      ups += pickEvent(ETRC_LAUNCH_PRICE * 1.6, random).sign > 0
        ? 1
        : 0
    }
    expect(ups).toBeLessThan(80)
    ups = 0
    for (let i = 0; i < 200; i++) {
      ups += pickEvent(ETRC_LAUNCH_PRICE * 0.6, random).sign > 0
        ? 1
        : 0
    }
    expect(ups).toBeGreaterThan(120)
  })

  it('takes the fee on sales only', () => {
    expect(costFor(10, 100)).toBe(1000)
    expect(proceedsFor(10, 100)).toBe(Math.floor(1000 * (1 - ETRC_FEE)))
    expect(maxShares(1050, 100)).toBe(10)
    expect(maxShares(50, 100)).toBe(0)
  })

  it('averages the buying price', () => {
    expect(averageAfter(10, 100, 10, 120)).toBe(110)
    expect(averageAfter(0, 0, 5, 80)).toBe(80)
  })

  it('reads a chart period from the right history', () => {
    const now = 100 * 60_000
    const history = {
      minutes: Array.from({ length: 100 }, (_, i) => [i * 60_000, 100 + i] as const),
      fiveMinutes: [] as (readonly [number, number])[],
      hours: [] as (readonly [number, number])[],
    }
    const points = seriesFor('h1', history, 150, now)
    expect(points[0]![0]).toBeGreaterThanOrEqual(now - 3_600_000)
    expect(points.at(-1)).toEqual([now, 150])
  })

  it('keeps only strong events on long periods', () => {
    const calm = () => 0.5
    const small = createEvent({ key: 'a', sign: 1, tier: 1 }, 0, calm)
    const big = createEvent({ key: 'b', sign: 1, tier: 3 }, 0, calm)
    expect(markersFor([small, big], 'h1', 0)).toHaveLength(2)
    expect(markersFor([small, big], 'm1', 0)).toEqual([big])
  })
})

describe('order quantity', () => {
  it('reads what the player types', () => {
    expect(parseQuantity('250')).toBe(250)
    expect(parseQuantity('1 000 000')).toBe(1_000_000)
    expect(parseQuantity('')).toBe(0)
    expect(parseQuantity('abc')).toBe(0)
    expect(parseQuantity('-5')).toBe(0)
    expect(parseQuantity('9'.repeat(30))).toBe(ETRC_MAX_QUANTITY)
  })

  it('refuses orders the cash or the shares cannot cover', () => {
    expect(checkOrder('buy', 0, 1000, 0, 100)).toBe('empty')
    expect(checkOrder('buy', 10, 1000, 0, 100)).toBeNull()
    expect(checkOrder('buy', 11, 1000, 0, 100)).toBe('cash')
    expect(checkOrder('sell', 5, 0, 4, 100)).toBe('shares')
    expect(checkOrder('sell', 4, 0, 4, 100)).toBeNull()
  })
})
