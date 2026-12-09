import { describe, expect, it } from 'vitest'
import { LEVEL_UP_HEAL_CAP_PERCENT, levelUpHeal } from './levelUpHeal'

describe('levelUpHeal', () => {
  it('rend 25 % des PV max pour un niveau', () => {
    expect(levelUpHeal({
      levelsGained: 1,
      maxHp: 200,
      hpCurrent: 10,
      usedPercent: 0,
    }))
      .toEqual({ amount: 50, usedPercent: 25 })
  })
  it('plafonne à 50 % pour plusieurs niveaux d\'un coup', () => {
    expect(levelUpHeal({
      levelsGained: 4,
      maxHp: 200,
      hpCurrent: 0,
      usedPercent: 0,
    }))
      .toEqual({ amount: 100, usedPercent: LEVEL_UP_HEAL_CAP_PERCENT })
  })
  it('cumule sur le combat puis s\'arrête au plafond', () => {
    const a = levelUpHeal({
      levelsGained: 1,
      maxHp: 100,
      hpCurrent: 0,
      usedPercent: 0,
    })
    const b = levelUpHeal({
      levelsGained: 1,
      maxHp: 100,
      hpCurrent: a.amount,
      usedPercent: a.usedPercent,
    })
    const c = levelUpHeal({
      levelsGained: 1,
      maxHp: 100,
      hpCurrent: a.amount + b.amount,
      usedPercent: b.usedPercent,
    })
    expect([a.amount, b.amount, c.amount]).toEqual([25, 25, 0])
  })
  it('ne dépasse jamais les PV max', () => {
    expect(levelUpHeal({
      levelsGained: 2,
      maxHp: 100,
      hpCurrent: 90,
      usedPercent: 0,
    }).amount).toBe(10)
  })
  it('ne soigne pas sans niveau gagné', () => {
    expect(levelUpHeal({
      levelsGained: 0,
      maxHp: 100,
      hpCurrent: 1,
      usedPercent: 0,
    }).amount).toBe(0)
  })
})
