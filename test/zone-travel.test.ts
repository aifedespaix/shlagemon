import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { zonesData } from '~/data/zones'
import { useZoneTravelStore } from '~/stores/zoneTravel'
import { buildZigzagPath } from '~/utils/mapPaths'
import { easeInOut, MAP_TRIP_MAX_MS, partialPath, pathLength, pointAt, stepDuration, travelParts, walkProgress } from '~/utils/zoneTravel'

const savages = zonesData.filter(z => z.type === 'sauvage' && z.position)
const zone = (id: string) => zonesData.find(z => z.id === id)!

describe('travelParts', () => {
  it('follows the zigzag between two wild zones', () => {
    const parts = travelParts(zone('plaine-kekette'), zone('bois-de-bouffon'), savages)
    expect(parts).toHaveLength(1)
    expect(parts[0].kind).toBe('wild')
    const full = buildZigzagPath(savages)
    expect(parts[0].points).toEqual(full.slice(0, 3))
  })

  it('reverses the path when going back', () => {
    const fwd = travelParts(zone('plaine-kekette'), zone('bois-de-bouffon'), savages)
    const back = travelParts(zone('bois-de-bouffon'), zone('plaine-kekette'), savages)
    expect(back[0].points).toEqual(fwd[0].points.slice().reverse())
  })

  it('walks the green path to a village and back from it', () => {
    const to = travelParts(zone('bois-de-bouffon'), zone('village-veaux-du-gland'), savages)
    expect(to.map(p => p.kind)).toEqual(['village'])
    const from = travelParts(zone('village-veaux-du-gland'), zone('chemin-du-slip'), savages)
    expect(from.map(p => p.kind)).toEqual(['village', 'wild'])
    expect(from[0].points).toEqual(to[0].points.slice().reverse())
  })

  it('ends on the position of the arrival zone', () => {
    const parts = travelParts(zone('plaine-kekette'), zone('bois-de-bouffon'), savages)
    const last = parts[parts.length - 1].points.at(-1)!
    expect(last).toEqual([zone('bois-de-bouffon').position.lat, zone('bois-de-bouffon').position.lng])
  })
})

describe('path helpers', () => {
  const pts: [number, number][] = [
    [0, 0],
    [0, 10],
    [10, 10],
  ]
  it('measures and cuts a path', () => {
    expect(pathLength(pts)).toBe(20)
    expect(partialPath(pts, 0.25)).toEqual([
      [0, 0],
      [0, 5],
    ])
    expect(partialPath(pts, 1)).toEqual(pts)
    expect(pointAt(pts, 0.75)).toEqual([5, 10])
  })

  it('keeps durations in bounds and shortens chained steps', () => {
    const parts = travelParts(zone('plaine-kekette'), zone('bois-de-bouffon'), savages)
    const single = stepDuration(parts, 1, false)
    expect(single).toBeGreaterThanOrEqual(520)
    expect(single).toBeLessThanOrEqual(4000)
    expect(stepDuration(parts, 1, true)).toBeLessThan(single)
    expect(stepDuration(parts, 0.5, false)).toBeCloseTo(single / 2)
  })

  it('walks at a uniform pace, bounded', () => {
    const one = travelParts(savages[0], savages[1], savages)
    const three = travelParts(savages[0], savages[3], savages)
    const six = travelParts(savages[0], savages[9], savages)
    const all = travelParts(savages[0], savages[savages.length - 1], savages)
    const len = (p: typeof one) => p.reduce((s, x) => s + pathLength(x.points), 0)
    const d1 = stepDuration(one, 1, false)
    const d3 = stepDuration(three, 1, false)
    const d6 = stepDuration(six, 1, false)
    expect(d3 / len(three)).toBeCloseTo(d6 / len(six), 5)
    expect(d3).toBeGreaterThan(d1 * 1.5)
    expect(d6).toBeGreaterThan(d3)
    expect(stepDuration(all, 1, false)).toBe(4000)
    expect(stepDuration(all, 1, false, MAP_TRIP_MAX_MS)).toBe(MAP_TRIP_MAX_MS)
  })

  it('walkProgress goes 0 to 1, monotonic, constant in the middle', () => {
    expect(walkProgress(0)).toBe(0)
    expect(walkProgress(1)).toBeCloseTo(1)
    let prev = 0
    for (let i = 1; i <= 20; i++) {
      const v = walkProgress(i / 20)
      expect(v).toBeGreaterThanOrEqual(prev)
      prev = v
    }
    expect(walkProgress(0.5) - walkProgress(0.4)).toBeCloseTo(walkProgress(0.6) - walkProgress(0.5))
    expect(walkProgress(0.3, 0, 0)).toBeCloseTo(0.3)
  })

  it('eases from 0 to 1', () => {
    expect(easeInOut(0)).toBe(0)
    expect(easeInOut(1)).toBe(1)
    expect(easeInOut(0.5)).toBeCloseTo(0.5)
  })
})

describe('zoneTravel store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('starts a trip', () => {
    const s = useZoneTravelStore()
    s.step('plaine-kekette', 'bois-de-bouffon')
    expect(s.active).toBe(true)
    expect(s.fromId).toBe('plaine-kekette')
    expect(s.toId).toBe('bois-de-bouffon')
    expect(s.fade).toBe(0)
  })

  it('starts a trip from the open map without fading it in', () => {
    const s = useZoneTravelStore()
    s.step('plaine-kekette', 'chemin-du-slip', { fromMap: true })
    expect(s.fromMap).toBe(true)
    expect(s.fade).toBe(1)
    s.reset()
    expect(s.fromMap).toBe(false)
  })

  it('marks an arrival for the scene', () => {
    const s = useZoneTravelStore()
    expect(s.arrivalAt).toBe(0)
    s.markArrival()
    expect(s.arrivalAt).toBeGreaterThan(0)
  })

  it('chains steps on the same trip', () => {
    const s = useZoneTravelStore()
    s.step('plaine-kekette', 'bois-de-bouffon')
    s.step('bois-de-bouffon', 'village-veaux-du-gland')
    expect(s.route).toEqual(['plaine-kekette', 'bois-de-bouffon', 'village-veaux-du-gland'])
  })

  it('skips and resets', () => {
    const s = useZoneTravelStore()
    s.step('plaine-kekette', 'bois-de-bouffon')
    s.skip()
    expect(s.skipRequested).toBe(true)
    s.reset()
    expect(s.active).toBe(false)
    expect(s.route).toEqual([])
    expect(s.skipRequested).toBe(false)
  })
})
