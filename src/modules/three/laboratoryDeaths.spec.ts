import { describe, expect, it } from 'vitest'
import { pickDeathStyle } from './laboratoryDeaths'

describe('pickDeathStyle', () => {
  it('fait imploser tout ce que le trou noir avale', () => {
    expect(pickDeathStyle('hole', 'rock')).toBe('crumple')
    expect(pickDeathStyle('hole', 'volatile')).toBe('crumple')
  })

  it('gonfle les volatils et implose les Taurus', () => {
    expect(pickDeathStyle('laser', 'volatile')).toBe('swell')
    expect(pickDeathStyle('laser', 'relic')).toBe('crumple')
  })

  it('varie les morts au laser', () => {
    const styles = new Set(Array.from({ length: 12 }, (_, i) => pickDeathStyle('laser', 'rock', () => i / 12)))
    expect(styles).toEqual(new Set(['shatter', 'crumple', 'slice', 'vapor']))
  })
})
