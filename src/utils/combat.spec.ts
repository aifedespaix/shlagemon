import { describe, expect, it } from 'vitest'
import { duelHits } from './battleDifficulty'
import { BOSS_MIN_HITS_TO_DIE, BOSS_MULTIPLIER_MAX, BOSS_MULTIPLIER_MIN, bossDamageMultiplier, combatTempo } from './combat'
import { baseStats, levelBoost, statWithRarity } from './dexFactory'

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

describe('combatTempo jusqu\'au niveau 200', () => {
  it('continue de grandir au-delà du niveau 100', () => {
    expect(combatTempo(150)).toBeGreaterThan(combatTempo(100))
    expect(combatTempo(200)).toBeCloseTo(224, -1)
  })

  it('ne grandit plus au-delà du niveau 200', () => {
    expect(combatTempo(300)).toBe(combatTempo(200))
  })
})

function mon(level: number, rarity: number) {
  const boost = levelBoost(level)
  return {
    attack: Math.floor(statWithRarity(baseStats.attack, rarity) * boost),
    defense: Math.floor(statWithRarity(baseStats.defense, rarity) * boost),
    hp: Math.floor(statWithRarity(baseStats.hp, rarity) * boost / 5) * 5,
  }
}

/** Duel joueur (niveau 100) contre un boss : multiplicateur et nombres de coups. */
function bossFight(playerLevel: number, bossLevel: number, playerAttackBonus = 1) {
  const p = mon(playerLevel, 100)
  const e = mon(bossLevel, 100)
  const { playerHit, enemyHit } = duelHits({
    player: {
      attack: p.attack * playerAttackBonus,
      defense: p.defense,
      types: ['normal'],
      shiny: false,
      critChance: 0,
    },
    enemy: {
      attack: e.attack,
      defense: e.defense,
      types: ['normal'],
      shiny: false,
    },
    globalBonus: 1,
    musicBonus: 1,
    tempo: combatTempo(bossLevel),
  })
  const m = bossDamageMultiplier(playerHit, enemyHit, p.hp, e.hp)
  return { m, hitsToKill: e.hp / (playerHit * m), hitsToDie: p.hp / (enemyHit * m) }
}

describe('bossDamageMultiplier', () => {
  it('niveau 100 contre 100 : combat de boss sans one-shot', () => {
    const { m, hitsToKill, hitsToDie } = bossFight(100, 100)
    expect(m).toBeGreaterThanOrEqual(BOSS_MULTIPLIER_MIN)
    expect(m).toBeLessThanOrEqual(BOSS_MULTIPLIER_MAX)
    expect(hitsToKill).toBeGreaterThan(2)
    expect(hitsToDie).toBeGreaterThanOrEqual(BOSS_MIN_HITS_TO_DIE - 1e-9)
  })

  it('niveau 100 contre 150 : ni one-shot du boss, ni one-shot du joueur', () => {
    const { m, hitsToKill, hitsToDie } = bossFight(100, 150)
    expect(m).toBeLessThanOrEqual(BOSS_MULTIPLIER_MAX)
    expect(hitsToKill).toBeGreaterThan(2)
    expect(hitsToDie).toBeGreaterThanOrEqual(BOSS_MIN_HITS_TO_DIE - 1e-9)
  })

  it('un joueur surboosté (×10 en attaque) ne one-shot pas le boss', () => {
    const { hitsToKill, hitsToDie } = bossFight(100, 150, 10)
    expect(hitsToKill).toBeGreaterThan(2)
    expect(hitsToDie).toBeGreaterThanOrEqual(BOSS_MIN_HITS_TO_DIE - 1e-9)
  })

  it('reste dans [plancher, plafond] même avec des valeurs extrêmes', () => {
    expect(bossDamageMultiplier(1, 1e9, 100, 1e9)).toBe(BOSS_MULTIPLIER_MIN)
    expect(bossDamageMultiplier(1e9, 0, 100, 10)).toBe(BOSS_MULTIPLIER_MIN)
    expect(bossDamageMultiplier(1, 1, 1e9, 1e9)).toBe(BOSS_MULTIPLIER_MAX)
    expect(bossDamageMultiplier(0, 0, 100, 100)).toBe(BOSS_MULTIPLIER_MAX)
  })
})
