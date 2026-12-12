import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useZoneTravelStore } from '~/stores/zoneTravel'
import { TRAVEL_ASPECT, travelFrame } from '~/utils/zoneTravel'

describe('travelFrame', () => {
  it('keeps the aspect ratio and contains every point', () => {
    const pts = [
      { lat: -24, lng: 104 },
      { lat: -61, lng: 146 },
    ]
    const f = travelFrame(pts)
    expect(f.w / f.h).toBeCloseTo(TRAVEL_ASPECT)
    for (const p of pts) {
      expect(p.lng).toBeGreaterThanOrEqual(f.x)
      expect(p.lng).toBeLessThanOrEqual(f.x + f.w)
      expect(-p.lat).toBeGreaterThanOrEqual(f.y)
      expect(-p.lat).toBeLessThanOrEqual(f.y + f.h)
    }
  })

  it('does not over-zoom very close zones', () => {
    const f = travelFrame([
      { lat: 0, lng: 0 },
      { lat: 0, lng: 1 },
    ])
    expect(f.w).toBeGreaterThanOrEqual(70)
  })
})

describe('zoneTravel store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
  })

  it('shows then hides the trip', () => {
    const s = useZoneTravelStore()
    s.start('plaine-kekette', 'bois-de-bouffon')
    expect(s.active).toBe(true)
    vi.advanceTimersByTime(1000)
    expect(s.active).toBe(false)
  })

  it('chains quick steps from the original departure', () => {
    const s = useZoneTravelStore()
    s.start('plaine-kekette', 'bois-de-bouffon')
    s.start('bois-de-bouffon', 'village-veaux-du-gland')
    expect(s.fromId).toBe('plaine-kekette')
    expect(s.toId).toBe('village-veaux-du-gland')
  })

  it('cancels when coming back to the start', () => {
    const s = useZoneTravelStore()
    s.start('plaine-kekette', 'bois-de-bouffon')
    s.start('bois-de-bouffon', 'plaine-kekette')
    expect(s.active).toBe(false)
  })
})
