import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { carapouffe } from '../data/shlagemons/carapouffe'
import { useDuoPartnerStore } from './duoPartner'
import { useShlagedexStore } from './shlagedex'

describe('duoPartner store', () => {
  let dex: ReturnType<typeof useShlagedexStore>
  let duo: ReturnType<typeof useDuoPartnerStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    dex = useShlagedexStore()
    duo = useDuoPartnerStore()
    for (const lvl of [60, 58, 20]) {
      const mon = dex.createShlagemon(carapouffe)
      mon.lvl = lvl
    }
    dex.setActiveShlagemon(dex.shlagemons[0])
  })

  it('is always ready when no duo is required', () => {
    duo.configure(false, 50)
    expect(duo.ready).toBe(true)
  })

  it('auto-picks the best eligible partner and never the champion', () => {
    duo.configure(true, 50)
    expect(duo.partner?.lvl).toBe(58)
    expect(duo.eligible.map(m => m.lvl)).toEqual([58])
  })

  it('is not ready without an eligible partner', () => {
    duo.configure(true, 70)
    expect(duo.partner).toBeNull()
    expect(duo.ready).toBe(false)
  })

  it('relays once to the partner and restores the champion', () => {
    duo.configure(true, 50)
    const champion = dex.activeShlagemon!
    duo.begin()
    expect(duo.relay()).toBe(true)
    expect(dex.activeShlagemon?.lvl).toBe(58)
    expect(duo.relay()).toBe(false)
    duo.restore()
    expect(dex.activeShlagemon?.id).toBe(champion.id)
  })
})
