import type { Zone } from '../src/type'
import { describe, expect, it } from 'vitest'
import { buildNextStepPath, buildZigzagPath, roundPath } from '../src/utils/mapPaths'
import { zoneCondition } from '../src/utils/zoneCondition'

function z(id: string, lat: number, lng: number, extra: Record<string, unknown> = {}) {
  return ({
    id,
    name: id,
    type: 'sauvage',
    position: { lat, lng },
    minLevel: 1,
    maxLevel: 5,
    ...extra,
  }) as unknown as Zone
}

describe('roundPath', () => {
  it('keeps the ends and cuts the corner', () => {
    const out = roundPath([
      [0, 0],
      [0, 10],
      [10, 10],
    ], 4)
    expect(out[0]).toEqual([0, 0])
    expect(out.at(-1)).toEqual([10, 10])
    expect(out.length).toBeGreaterThan(3)
    expect(out.some(p => p[0] === 0 && p[1] === 10)).toBe(false)
  })

  it('never exceeds half of a short side', () => {
    const out = roundPath([
      [0, 0],
      [0, 2],
      [10, 2],
    ], 4)
    const maxLng = Math.max(...out.filter(p => p[0] < 1).map(p => p[1]))
    expect(maxLng).toBeLessThanOrEqual(2)
  })

  it('returns straight paths unchanged', () => {
    expect(roundPath([
      [0, 0],
      [5, 5],
    ])).toEqual([
      [0, 0],
      [5, 5],
    ])
  })
})

describe('buildNextStepPath', () => {
  const zones = [
    z('a', 0, 0),
    z('b', 10, 10),
    z('c', 20, 0),
    z('d', 30, 10),
  ]

  it('is the last segment of the zigzag towards the next zone', () => {
    const next = buildNextStepPath(zones, 2)
    const full = buildZigzagPath(zones)
    expect(next).toEqual(full.slice(2, 5))
    expect(next[0]).toEqual([10, 10])
    expect(next.at(-1)).toEqual([20, 0])
  })

  it('is empty when everything is open or nothing is', () => {
    expect(buildNextStepPath(zones, 4)).toEqual([])
    expect(buildNextStepPath(zones, 0)).toEqual([])
  })

  it('starts from the first zone when only one is open', () => {
    expect(buildNextStepPath(zones, 1)).toEqual(buildZigzagPath(zones.slice(0, 2)))
  })
})

describe('zoneCondition', () => {
  const sav = [
    z('a', 0, 0),
    z('b', 10, 10),
    z('c', 20, 0),
  ]
  const village = {
    id: 'v',
    name: 'v',
    type: 'village',
    attachedTo: 'b',
    position: { lat: 0, lng: 0 },
    minLevel: 20,
    pois: {},
  } as unknown as Zone
  const zones = [...sav, village]
  const base = { zones, highestLevel: 30, laboratoryUnlocked: false }

  it('asks for the king of the previous zone', () => {
    const c = zoneCondition(sav[2], {
      ...base,
      canAccess: zn => zn.id !== 'c',
      isKingDefeated: id => id === 'a',
    })
    expect(c).toEqual({ kind: 'king', zone: sav[1] })
  })

  it('asks for the level of a village whose zone is open', () => {
    const c = zoneCondition(village, {
      ...base,
      highestLevel: 10,
      canAccess: zn => zn.id !== 'v',
      isKingDefeated: () => true,
    })
    expect(c).toEqual({ kind: 'level', level: 20 })
  })

  it('asks for the wild zone first when it is closed', () => {
    const c = zoneCondition(village, {
      ...base,
      canAccess: zn => zn.id === 'a',
      isKingDefeated: () => false,
    })
    expect(c).toEqual({ kind: 'zone', zone: sav[1] })
  })

  it('returns null for an open zone', () => {
    expect(zoneCondition(sav[0], {
      ...base,
      canAccess: () => true,
      isKingDefeated: () => false,
    })).toBeNull()
  })
})
