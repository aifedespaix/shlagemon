import { describe, expect, it } from 'vitest'
import { averageHit, estimateDifficulty } from './battleDifficulty'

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
