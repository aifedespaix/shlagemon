import { describe, expect, it } from 'vitest'
import { zoneGuests } from '~/data/anomalyGuests'
import { allShlagemons } from '~/data/shlagemons'
import { zonesData } from '~/data/zones'
import { rollGuestPool } from './anomalyGuests'

describe('anomaly guests', () => {
  it('makes every species but Wem obtainable in a wild zone', () => {
    const reachable = new Set<string>(['wem'])
    for (const zone of zonesData.filter(z => z.type === 'sauvage')) {
      for (const base of zone.shlagemons ?? [])
        reachable.add(base.id)
      const guests = zoneGuests[zone.id]
      for (const base of [
        ...guests?.evolutions ?? [],
        ...guests?.rares ?? [],
      ])
        reachable.add(base.id)
    }
    expect(allShlagemons.filter(b => !reachable.has(b.id)).map(b => b.id)).toEqual([])
  })

  it('splits encounters between rares, evolutions and natives', () => {
    const guests = {
      evolutions: [allShlagemons[0]],
      rares: [allShlagemons[1]],
    }
    expect(rollGuestPool(guests, () => 0.05)).toBe(guests.rares)
    expect(rollGuestPool(guests, () => 0.3)).toBe(guests.evolutions)
    expect(rollGuestPool(guests, () => 0.9)).toBeNull()
    expect(rollGuestPool(undefined)).toBeNull()
  })
})
