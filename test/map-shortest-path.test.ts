import { describe, expect, it } from 'vitest'
import { savageZones } from '~/data/zones/savages'
import { villageZones } from '~/data/zones/villages'
import { buildShortestWildPath, buildZigzagPath } from '~/utils/mapPaths'
import { pathLength, travelParts } from '~/utils/zoneTravel'

const idx = (id: string) => savageZones.findIndex(z => z.id === id)
function chainLength(a: number, b: number) {
  return pathLength(buildZigzagPath(savageZones).slice(2 * Math.min(a, b), 2 * Math.max(a, b) + 1))
}

describe('shortest wild path', () => {
  it('keeps adjacent zones on the drawn road', () => {
    for (let i = 0; i < savageZones.length - 1; i++) {
      const p = buildShortestWildPath(savageZones, i, i + 1)
      expect(pathLength(p)).toBeCloseTo(chainLength(i, i + 1), 5)
    }
  })

  it('starts and ends on the zones, in both directions', () => {
    const a = idx('plaine-kekette')
    const b = idx('cratere-des-legends')
    const go = buildShortestWildPath(savageZones, a, b)
    const back = buildShortestWildPath(savageZones, b, a)
    expect(go[0]).toEqual([savageZones[a].position.lat, savageZones[a].position.lng])
    expect(go.at(-1)).toEqual([savageZones[b].position.lat, savageZones[b].position.lng])
    expect(pathLength(back)).toBeCloseTo(pathLength(go), 5)
  })

  it('never exceeds the zone by zone road and cuts the detours', () => {
    for (let a = 0; a < savageZones.length; a++) {
      for (let b = a + 1; b < savageZones.length; b++)
        expect(pathLength(buildShortestWildPath(savageZones, a, b))).toBeLessThanOrEqual(chainLength(a, b) + 1e-6)
    }
    const whole = pathLength(buildShortestWildPath(savageZones, 0, savageZones.length - 1))
    expect(whole).toBeLessThan(chainLength(0, savageZones.length - 1) * 0.7)
  })

  it('uses only axis-aligned stretches', () => {
    const p = buildShortestWildPath(savageZones, 0, savageZones.length - 1)
    for (let i = 1; i < p.length; i++)
      expect(p[i][0] === p[i - 1][0] || p[i][1] === p[i - 1][1]).toBe(true)
  })

  it('does not detour a trip to a village', () => {
    const v = villageZones.find(z => z.attachedTo === 'route-so-dom')!
    const parts = travelParts(savageZones[idx('route-so-dom')], v, savageZones)
    expect(parts).toHaveLength(1)
    expect(parts[0].kind).toBe('village')
  })
})
