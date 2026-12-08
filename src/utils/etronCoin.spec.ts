import { describe, expect, it } from 'vitest'
import { ETRC_FEE, ETRC_LAUNCH_PRICE, nextPrice, proceedsFor, tokensFor } from './etronCoin'

function seeded(seed = 1) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

describe('étron coin', () => {
  it('loses money on average', () => {
    const random = seeded(42)
    let total = 0
    const runs = 400
    for (let run = 0; run < runs; run++) {
      // Buy, hold one hour, sell.
      let price = ETRC_LAUNCH_PRICE
      const tokens = tokensFor(1000, price)
      let migrated = false
      for (let i = 0; i < 360; i++) {
        const step = nextPrice(price, random)
        price = step.price
        migrated ||= step.event === 'migration'
      }
      total += migrated
        ? 0
        : proceedsFor(tokens, price)
    }
    expect(total / runs).toBeLessThan(1000)
  })

  it('takes the fee both ways', () => {
    const tokens = tokensFor(1000, 100)
    expect(tokens).toBeCloseTo(10 * (1 - ETRC_FEE))
    expect(proceedsFor(tokens, 100)).toBe(Math.floor(1000 * (1 - ETRC_FEE) ** 2))
  })

  it('migrates to a new coin when the price collapses', () => {
    const draws = [0.0001, 0.5, 0.9]
    const step = nextPrice(1.001, () => draws.shift() ?? 0.9)
    expect(step).toEqual({ price: ETRC_LAUNCH_PRICE, event: 'migration' })
  })
})
