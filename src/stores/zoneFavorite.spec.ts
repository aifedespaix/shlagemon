import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { carapouffe } from '../data/shlagemons/carapouffe'
import { useShlagedexStore } from './shlagedex'
import { useZoneStore } from './zone'
import { useZoneFavoriteStore } from './zoneFavorite'

describe('zoneFavorite store', () => {
  let dex: ReturnType<typeof useShlagedexStore>
  let zone: ReturnType<typeof useZoneStore>
  let fav: ReturnType<typeof useZoneFavoriteStore>
  let ids: string[]

  beforeEach(() => {
    setActivePinia(createPinia())
    dex = useShlagedexStore()
    zone = useZoneStore()
    fav = useZoneFavoriteStore()
    ids = zone.zones.map(z => z.id)
    dex.createShlagemon(carapouffe)
    dex.createShlagemon(carapouffe)
    dex.setActiveShlagemon(dex.shlagemons[0])
  })

  it('imposes the favorite on entering and offers to restore on leaving', () => {
    const [a, b] = ids
    fav.set(b, dex.shlagemons[1])
    zone.setZone(b)
    expect(dex.activeShlagemon?.id).toBe(dex.shlagemons[1].id)
    zone.setZone(a)
    expect(fav.leave?.origin.id).toBe(dex.shlagemons[0].id)
    fav.resolve(true)
    expect(dex.activeShlagemon?.id).toBe(dex.shlagemons[0].id)
  })

  it('keeps the imposed one when asked', () => {
    const [a, b] = ids
    fav.set(b, dex.shlagemons[1])
    zone.setZone(b)
    zone.setZone(a)
    fav.resolve(false)
    expect(dex.activeShlagemon?.id).toBe(dex.shlagemons[1].id)
    expect(fav.leave).toBeNull()
  })

  it('does not ask after a manual change of main', () => {
    const [a, b] = ids
    fav.set(b, dex.shlagemons[1])
    zone.setZone(b)
    dex.setActiveShlagemon(dex.shlagemons[0])
    zone.setZone(a)
    expect(fav.leave).toBeNull()
  })

  it('locked XP gives no experience', () => {
    const mon = dex.shlagemons[0]
    mon.xpLocked = true
    expect(dex.effectiveXpGain(mon, 100)).toBe(0)
  })
})
