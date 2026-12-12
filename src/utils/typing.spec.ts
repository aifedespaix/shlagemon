import { describe, expect, it } from 'vitest'
import { visibleChars } from './typing'

describe('visibleChars', () => {
  it('shows the first character immediately', () => {
    expect(visibleChars(0, 15, 10)).toBe(1)
  })

  it('depends only on elapsed time, not on tick count', () => {
    // A frame dropped for 300 ms catches up: 300 / 15 = 20 more characters.
    expect(visibleChars(300, 15, 100)).toBe(21)
    expect(visibleChars(299, 15, 100)).toBe(20)
  })

  it('is clamped to the text length', () => {
    expect(visibleChars(10_000, 15, 5)).toBe(5)
    expect(visibleChars(0, 15, 0)).toBe(0)
    expect(visibleChars(-5, 15, 5)).toBe(1)
  })

  it('shows everything when speed is zero', () => {
    expect(visibleChars(0, 0, 8)).toBe(8)
  })
})
