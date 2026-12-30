import { describe, expect, it } from 'vitest'
import { allowDirectGameEntry, consumeDirectGameEntry, homeRouteFor } from '../src/utils/gameEntry'

describe('game entry', () => {
  it('sends a launch on the game page to the home of the same language', () => {
    expect(homeRouteFor('fr-play')).toBe('fr-home')
    expect(homeRouteFor('en-play')).toBe('en-home')
    expect(homeRouteFor('fr-shlagedex')).toBeNull()
    expect(homeRouteFor(undefined)).toBeNull()
  })

  it('lets a new game reload straight into the game, once', () => {
    allowDirectGameEntry()
    expect(consumeDirectGameEntry()).toBe(true)
    expect(consumeDirectGameEntry()).toBe(false)
  })
})
