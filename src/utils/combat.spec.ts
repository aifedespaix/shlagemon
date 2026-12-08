import { describe, expect, it } from 'vitest'
import { combatTempo } from './combat'
import { baseStats, levelBoost } from './dexFactory'

/** Coups nécessaires pour vaincre un ennemi de même niveau et même rareté. */
function hitsToWin(level: number, tempo: number): number {
  const boost = levelBoost(level)
  const attack = baseStats.attack * boost
  const defense = baseStats.defense * boost
  const hp = baseStats.hp * boost
  return hp / (attack * 100 / (100 + defense) * tempo)
}

describe('combatTempo', () => {
  it('ne change rien au niveau 1', () => {
    expect(combatTempo(1)).toBe(1)
  })

  it('monte avec le niveau, jusqu\'à ~5,3 au niveau 100', () => {
    expect(combatTempo(50)).toBeGreaterThan(combatTempo(20))
    expect(combatTempo(100)).toBeCloseTo(5.33, 1)
  })

  it('garde le même nombre de coups à niveau égal, du niveau 1 au niveau 100', () => {
    const early = hitsToWin(1, combatTempo(1))
    for (const level of [10, 40, 70, 100])
      expect(hitsToWin(level, combatTempo(level))).toBeCloseTo(early, 6)
  })

  it('sans tempo, un combat de niveau 100 durait plus de 5 fois plus longtemps', () => {
    expect(hitsToWin(100, 1) / hitsToWin(1, 1)).toBeGreaterThan(5)
  })

  it('reste à 1 pour un niveau invalide', () => {
    expect(combatTempo(0)).toBe(1)
  })
})
