import type { GauntletEstimate } from './battleDifficulty'
import type { DexShlagemon } from '~/type/shlagemon'
import { describe, expect, it } from 'vitest'
import { averageRarity, isBetterOutlook, limitingFactor, statPower, strongerCandidate } from './kingScouting'

function mon(id: string, rarity: number, lvl: number, busy = false): DexShlagemon {
  return { id, rarity, lvl, busy } as DexShlagemon
}

const kingTeam = [
  mon('a', 20, 38),
  mon('b', 20, 39),
  mon('c', 22, 40),
  mon('d', 20, 41),
]

describe('averageRarity', () => {
  it('rounds the mean and handles empty teams', () => {
    expect(averageRarity(kingTeam)).toBe(21)
    expect(averageRarity([])).toBe(0)
  })
})

describe('limitingFactor', () => {
  it('blames rarity for a wild-caught champion at the zone cap', () => {
    expect(limitingFactor(mon('p', 12, 39), kingTeam)).toBe('rarity')
  })

  it('does not blame a couple of levels below the boss', () => {
    expect(limitingFactor(mon('p', 30, 39), kingTeam)).toBe('type')
  })

  it('blames the level when the rarity is fine', () => {
    expect(limitingFactor(mon('p', 30, 30), kingTeam)).toBe('level')
  })

  it('picks the worst of both', () => {
    expect(limitingFactor(mon('p', 19, 30), kingTeam)).toBe('level')
    expect(limitingFactor(mon('p', 5, 36), kingTeam)).toBe('rarity')
  })
})

describe('statPower', () => {
  it('ranks by rarity and level together', () => {
    expect(statPower(mon('a', 60, 30))).toBeGreaterThan(statPower(mon('b', 10, 35)))
  })
})

describe('isBetterOutlook', () => {
  const deadlyEarly: GauntletEstimate = { level: 'deadly', fallsAt: 0, hpLeftRatio: 0 }
  const deadlyLate: GauntletEstimate = { level: 'deadly', fallsAt: 3, hpLeftRatio: 0 }
  const easy: GauntletEstimate = { level: 'easy', fallsAt: null, hpLeftRatio: 0.5 }
  const easier: GauntletEstimate = { level: 'easy', fallsAt: null, hpLeftRatio: 0.8 }

  it('prefers a lower difficulty, then falling later, then more HP left', () => {
    expect(isBetterOutlook(easy, deadlyLate)).toBe(true)
    expect(isBetterOutlook(deadlyLate, deadlyEarly)).toBe(true)
    expect(isBetterOutlook(easier, easy)).toBe(true)
    expect(isBetterOutlook(easy, easier)).toBe(false)
  })
})

describe('strongerCandidate', () => {
  // Estimation factice : la difficulté dépend seulement de la rareté.
  function estimate(m: DexShlagemon): GauntletEstimate {
    if (m.rarity >= 40)
      return { level: 'easy', fallsAt: null, hpLeftRatio: m.rarity / 100 }
    if (m.rarity >= 20)
      return { level: 'hard', fallsAt: 2, hpLeftRatio: 0 }
    return { level: 'deadly', fallsAt: 0, hpLeftRatio: 0 }
  }

  it('suggests the idle Shlagémon with the best outlook', () => {
    const active = mon('p', 12, 39)
    const best = mon('x', 48, 36)
    const busy = mon('y', 90, 40, true)
    expect(strongerCandidate([
      active,
      mon('z', 25, 39),
      mon('w', 41, 30),
      best,
      busy,
    ], active, estimate)).toBe(best)
  })

  it('stays quiet when nothing beats the active one by a whole level', () => {
    const active = mon('p', 45, 40)
    expect(strongerCandidate([
      active,
      mon('z', 80, 40),
    ], active, estimate)).toBeNull()
  })
})
