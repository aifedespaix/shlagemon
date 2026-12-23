import type { Zone } from '~/type/zone'
import { describe, expect, it } from 'vitest'
import { formatPlaytime, hasPerfectGenes, podium, rarityHistogram } from './dexStats'
import { mergeRecords, totalCaptures } from './monRecord'
import { unlockStep } from './obtainGuide'

describe('dex statistics', () => {
  it('ranks the best three and ignores empty counters', () => {
    expect(podium([1, 0, 5, 3, 4], v => v).map(e => e.value)).toEqual([5, 4, 3])
    expect(podium([0, 0], v => v)).toEqual([])
  })

  it('hides the band above 100 before the anomaly', () => {
    const mons = [
      { rarity: 10 },
      { rarity: 100 },
      { rarity: 180 },
    ]
    expect(rarityHistogram(mons, false).at(-1)).toEqual({ label: '100', count: 2 })
    expect(rarityHistogram(mons, true).slice(-2).map(b => b.count)).toEqual([1, 1])
  })

  it('spots perfect genes and formats long play times', () => {
    expect(hasPerfectGenes({
      genes: { hp: 5, attack: 5, defense: 5 },
    })).toBe(true)
    expect(hasPerfectGenes({})).toBe(false)
    expect(formatPlaytime(94 * 3600 + 120)).toBe('94 h 02')
  })

  it('keeps captures and counters through a merge', () => {
    const merged = mergeRecords({ fights: 2, bestHit: 9 }, { fights: 3, captures: 4, bestHit: 5 })
    expect(merged).toMatchObject({ fights: 5, captures: 4, bestHit: 9 })
    expect(totalCaptures({ captureCount: 2, record: merged })).toBe(6)
  })
})

describe('unlock step', () => {
  const zones = [
    {
      id: 'a',
      type: 'sauvage',
      maxLevel: 5,
      minLevel: 1,
    },
    {
      id: 'b',
      type: 'sauvage',
      maxLevel: 10,
      minLevel: 5,
    },
    {
      id: 'c',
      type: 'sauvage',
      maxLevel: 20,
      minLevel: 10,
    },
  ] as unknown as Zone[]
  const ctx = {
    zones,
    canAccess: (z: Zone) => (z.id as string) !== 'c',
    isKingDefeated: (id: string) => id === 'a',
    labUnlocked: false,
  }

  it('points at the next king standing in the way', () => {
    expect(unlockStep(zones[2], ctx)).toEqual({ kind: 'king', zone: zones[1] })
    expect(unlockStep(zones[0], ctx)).toBeNull()
  })
})
