import type { TypeName } from '~/type'
import { describe, expect, it } from 'vitest'
import { averageHit, duelHits, estimateDifficulty, estimateGauntlet, runGauntlet } from './battleDifficulty'

const base = { playerMaxHp: 100, tickMs: 1000 }

describe('estimateDifficulty', () => {
  it('facile : le joueur gagne seul avec une grande marge', () => {
    const r = estimateDifficulty({
      ...base,
      playerHit: 50,
      enemyHit: 5,
      playerHp: 100,
      enemyHp: 100,
    })
    expect(r.level).toBe('easy')
    expect(r.clicksNeeded).toBe(0)
    expect(r.secondsToWin).toBe(2)
    expect(r.secondsToLose).toBe(20)
  })

  it('moyen : victoire seule mais de justesse', () => {
    const r = estimateDifficulty({
      ...base,
      playerHit: 10,
      enemyHit: 9,
      playerHp: 100,
      enemyHp: 100,
    })
    expect(r.level).toBe('medium')
  })

  it('difficile : il faut quelques clics', () => {
    // sans clic : tKill 20 s > tDie 10 s ; à 2 clics/s : tKill 100/30 ≈ 3,3 s
    const r = estimateDifficulty({
      ...base,
      playerHit: 5,
      enemyHit: 10,
      playerHp: 100,
      enemyHp: 100,
    })
    expect(r.level).toBe('hard')
    expect(r.clicksNeeded).toBe(2)
  })

  it('dangereux : il faut cliquer à fond', () => {
    // 4 clics/s = 40 dps + 1 → tKill ≈ 2,4 s ; 2 clics/s : 5 s > tDie 3,3 s
    const r = estimateDifficulty({
      ...base,
      playerHit: 1,
      enemyHit: 30,
      playerHp: 100,
      enemyHp: 100,
    })
    expect(r.level).toBe('dangerous')
    expect(r.clicksNeeded).toBe(4)
  })

  it('mortel : même en cliquant à fond, impossible sans potions', () => {
    const r = estimateDifficulty({
      ...base,
      playerHit: 1,
      enemyHit: 200,
      playerHp: 100,
      enemyHp: 1000,
    })
    expect(r.level).toBe('deadly')
    expect(r.clicksNeeded).toBeNull()
  })

  it('pV du joueur à 0 : compte comme PV pleins (soin au départ)', () => {
    const r = estimateDifficulty({
      ...base,
      playerHit: 50,
      enemyHit: 5,
      playerHp: 0,
      enemyHp: 100,
    })
    expect(r.level).toBe('easy')
  })

  it('ennemi sans dégâts : facile', () => {
    const r = estimateDifficulty({
      ...base,
      playerHit: 5,
      enemyHit: 0,
      playerHp: 100,
      enemyHp: 100,
    })
    expect(r.level).toBe('easy')
    expect(r.secondsToLose).toBe(Infinity)
  })

  it('la difficulté baisse quand les PV ennemis baissent', () => {
    const full = estimateDifficulty({
      ...base,
      playerHit: 5,
      enemyHit: 10,
      playerHp: 100,
      enemyHp: 100,
    })
    const low = estimateDifficulty({
      ...base,
      playerHit: 5,
      enemyHit: 10,
      playerHp: 100,
      enemyHp: 20,
    })
    expect(low.margin).toBeGreaterThan(full.margin)
  })

  it('respecte le délai entre coups (tickMs)', () => {
    const slow = estimateDifficulty({
      ...base,
      tickMs: 2000,
      playerHit: 50,
      enemyHit: 5,
      playerHp: 100,
      enemyHp: 100,
    })
    expect(slow.secondsToWin).toBe(4)
  })
})

describe('averageHit', () => {
  it('applique la défense sans variance', () => {
    const hit = averageHit({
      attack: 100,
      attackerTypes: ['normal'],
      defenderTypes: ['normal'],
      defense: 100,
    })
    expect(hit).toBeCloseTo(51, 5)
  })

  it('moyenne les types de l\'attaquant et applique l\'avantage de type', () => {
    const solo = averageHit({
      attack: 100,
      attackerTypes: ['feu'],
      defenderTypes: ['plante'],
      defense: 0,
    })
    const neutral = averageHit({
      attack: 100,
      attackerTypes: ['normal'],
      defenderTypes: ['normal'],
      defense: 0,
    })
    expect(solo).toBeGreaterThan(neutral)
    const mixed = averageHit({
      attack: 100,
      attackerTypes: ['feu', 'normal'],
      defenderTypes: ['plante'],
      defense: 0,
    })
    expect(mixed).toBeLessThan(solo)
    expect(mixed).toBeGreaterThan(neutral)
  })

  it('infflige au moins 1', () => {
    expect(averageHit({
      attack: 0,
      attackerTypes: ['normal'],
      defenderTypes: ['normal'],
      defense: 999,
    })).toBe(1)
  })
})

describe('duelHits', () => {
  const side = {
    attack: 100,
    defense: 0,
    types: ['normal'] as TypeName[],
    shiny: false,
  }

  it('applies the global bonus to the player only, the music to both', () => {
    const hits = duelHits({
      player: side,
      enemy: side,
      globalBonus: 1.5,
      musicBonus: 1.1,
    })
    expect(hits.playerHit).toBeCloseTo(averageHit({
      attack: 100 * 1.5 * 1.1,
      attackerTypes: ['normal'],
      defenderTypes: ['normal'],
      defense: 0,
    }))
    expect(hits.enemyHit).toBeCloseTo(averageHit({
      attack: 100 * 1.1,
      attackerTypes: ['normal'],
      defenderTypes: ['normal'],
      defense: 0,
      defenseBonus: 1.5,
    }))
  })

  it('applies the combat tempo to both sides alike', () => {
    const plain = duelHits({
      player: side,
      enemy: side,
      globalBonus: 1.2,
      musicBonus: 1,
    })
    const fast = duelHits({
      player: side,
      enemy: side,
      globalBonus: 1.2,
      musicBonus: 1,
      tempo: 3,
    })
    expect(fast.playerHit).toBeCloseTo(plain.playerHit * 3)
    expect(fast.enemyHit).toBeCloseTo(plain.enemyHit * 3)
  })

  it('boosts shiny attackers', () => {
    const plain = duelHits({
      player: side,
      enemy: side,
      globalBonus: 1,
      musicBonus: 1,
    })
    const shiny = duelHits({
      player: { ...side, shiny: true },
      enemy: side,
      globalBonus: 1,
      musicBonus: 1,
    })
    expect(shiny.playerHit).toBeCloseTo(plain.playerHit * 1.15)
  })
})

describe('gauntlet', () => {
  const stage = { playerHit: 10, enemyHit: 10, enemyHp: 50 }

  it('carries the damage over and heals part of it after each win', () => {
    // 5 s pour tuer, 50 PV perdus, puis 15 % des 50 manquants rendus.
    const run = runGauntlet({
      stages: [stage, stage],
      playerMaxHp: 100,
      healPercent: 15,
    }, 0)
    expect(run.survived).toBe(true)
    expect(run.hpLeft).toBeCloseTo((57.5 - 50) + (100 - 7.5) * 0.15)
  })

  it('reports the opponent you fall against', () => {
    const run = runGauntlet({
      stages: [stage, stage, stage],
      playerMaxHp: 100,
      healPercent: 15,
    }, 0)
    expect(run).toEqual({ survived: false, fallsAt: 2, hpLeft: 0 })
  })

  it('grades the whole run on the same click thresholds', () => {
    expect(estimateGauntlet({
      stages: [stage],
      playerMaxHp: 100,
      healPercent: 15,
    }).level).toBe('easy')
    expect(estimateGauntlet({
      stages: [stage],
      playerMaxHp: 60,
      healPercent: 15,
    }).level).toBe('medium')
    expect(estimateGauntlet({
      stages: [stage, stage, stage],
      playerMaxHp: 100,
      healPercent: 15,
    }).level).toBe('hard')
    const hopeless = estimateGauntlet({
      stages: [
        { playerHit: 1, enemyHit: 50, enemyHp: 5000 },
      ],
      playerMaxHp: 100,
      healPercent: 15,
    })
    expect(hopeless).toMatchObject({ level: 'deadly', fallsAt: 0 })
  })
})
