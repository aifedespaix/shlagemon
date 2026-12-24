import { describe, expect, it } from 'vitest'
import { addDrink, clubDrinkPrice, DRINK_DURATION_MS, drunkIntensity, drunkLevel, MAX_DRUNK_MS, pickGossip, roundPrice } from './barRound'

describe('roundPrice', () => {
  it('costs about five wins of the highest wild zone', () => {
    expect(roundPrice(20)).toBe(80)
    expect(roundPrice(40)).toBe(1280)
    expect(roundPrice(0)).toBe(roundPrice(1))
  })
})

describe('clubDrinkPrice', () => {
  it('is twenty times cheaper than a round, never free', () => {
    expect(clubDrinkPrice(20)).toBe(4)
    expect(clubDrinkPrice(40)).toBe(64)
    expect(clubDrinkPrice(1)).toBe(1)
  })
})

describe('drunkenness', () => {
  const now = 1_000_000

  it('goes up one level per drink, up to drunk', () => {
    let until = 0
    until = addDrink(until, now)
    expect(drunkLevel(until, now)).toBe(1)
    until = addDrink(until, now)
    expect(drunkLevel(until, now)).toBe(2)
    until = addDrink(until, now)
    expect(drunkLevel(until, now)).toBe(3)
    until = addDrink(until, now)
    until = addDrink(until, now)
    until = addDrink(until, now)
    expect(drunkLevel(until, now)).toBe(5)
    expect(until - now).toBe(MAX_DRUNK_MS)
  })

  it('fades level by level, then sobers up', () => {
    const until = now + MAX_DRUNK_MS
    expect(drunkLevel(until, now + DRINK_DURATION_MS + 1)).toBe(4)
    expect(drunkLevel(until, now + 4 * DRINK_DURATION_MS + 1)).toBe(1)
    expect(drunkLevel(until, until)).toBe(0)
  })

  it('fades smoothly from 1 to 0', () => {
    const until = now + MAX_DRUNK_MS
    expect(drunkIntensity(until, now)).toBe(1)
    expect(drunkIntensity(until, now + MAX_DRUNK_MS / 2)).toBe(0.5)
    expect(drunkIntensity(until, until + 1)).toBe(0)
  })

  it('starts from now when the previous drinks wore off', () => {
    expect(addDrink(now - 10, now)).toBe(now + DRINK_DURATION_MS)
  })
})

describe('pickGossip', () => {
  it('only picks unheard gossips', () => {
    expect(pickGossip(['a', 'b', 'c'], { a: true, c: true }, () => 0.99)).toBe('b')
  })

  it('returns null once everything was heard', () => {
    expect(pickGossip(['a'], { a: true })).toBeNull()
  })
})
