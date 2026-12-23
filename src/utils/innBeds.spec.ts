import { describe, expect, it } from 'vitest'
import { syncBeds } from './innBeds'

const empty = [null, null, null]

describe('syncBeds', () => {
  it('couche le nouvel arrivant dans le lit touché', () => {
    expect(syncBeds(empty, ['a'], 2)).toEqual([
      null,
      null,
      { id: 'a', phase: 'entering' },
    ])
  })

  it('ne déplace pas les dormeurs déjà là', () => {
    const beds = [
      null,
      { id: 'b', phase: 'asleep' as const },
      null,
    ]
    expect(syncBeds(beds, ['a', 'b'])).toEqual([
      { id: 'a', phase: 'entering' },
      beds[1],
      null,
    ])
  })

  it('garde le réveillé dans son lit le temps de se lever', () => {
    expect(syncBeds([
      { id: 'a', phase: 'asleep' },
    ], [])).toEqual([
      { id: 'a', phase: 'waking' },
    ])
  })

  it('donne le lit d\'un partant quand tout est pris', () => {
    expect(syncBeds([
      { id: 'a', phase: 'waking' },
    ], ['b'])).toEqual([
      { id: 'b', phase: 'entering' },
    ])
  })

  it('recouche un Shlagémon remis au lit pendant son réveil', () => {
    expect(syncBeds([
      { id: 'a', phase: 'waking' },
    ], ['a'])).toEqual([
      { id: 'a', phase: 'entering' },
    ])
  })
})
