import type { DexShlagemon } from '~/type/shlagemon'
import { describe, expect, it } from 'vitest'
import { applyEnemyKit, drinkEnemyHeal, enemyKitEffects, kitStatPercent, kitTier, rollEnemyKit, shouldEnemyHeal } from './enemyKit'

function mon(hp = 1000, hpCurrent = hp): DexShlagemon {
  return { hp, hpCurrent } as DexShlagemon
}

describe('enemyKit', () => {
  it('gives nothing under level 50', () => {
    expect(rollEnemyKit(49, true, () => 0)).toBeNull()
  })

  it('can roll nothing at all for a regular trainer', () => {
    expect(rollEnemyKit(55, false, () => 0.99)).toBeNull()
  })

  it('rolls a buff and heals for a king', () => {
    const kit = rollEnemyKit(70, true, () => 0)!
    expect(kit.buff).toEqual({ type: 'attack', percent: 50 })
    expect(kit.heals).toBe(1)
    expect(rollEnemyKit(85, true, () => 0)!.heals).toBe(2)
  })

  it('raises the tier with the level, a king one step higher', () => {
    expect(kitTier(55, false)).toBe(10)
    expect(kitTier(70, false)).toBe(25)
    expect(kitTier(90, false)).toBe(50)
    expect(kitTier(55, true)).toBe(25)
    expect(kitTier(90, true)).toBe(50)
  })

  it('vitality inflates the hit points', () => {
    const m = mon(1000)
    applyEnemyKit(m, {
      buff: { type: 'vitality', percent: 25 },
      heals: 0,
      healPercent: 25,
    })
    expect(m.hp).toBe(1250)
    expect(m.hpCurrent).toBe(1250)
  })

  it('exposes only the matching stat percent', () => {
    const m = mon()
    applyEnemyKit(m, {
      buff: { type: 'defense', percent: 25 },
      heals: 0,
      healPercent: 25,
    })
    expect(kitStatPercent(m, 'defense')).toBe(25)
    expect(kitStatPercent(m, 'attack')).toBe(0)
  })

  it('heals only when badly hurt, with a charge, and spends it', () => {
    const m = mon(1000, 300)
    applyEnemyKit(m, { heals: 1, healPercent: 35 })
    expect(shouldEnemyHeal(m, 0.1)).toBe(true)
    expect(shouldEnemyHeal(m, 0.9)).toBe(false)
    expect(shouldEnemyHeal({ ...m, hpCurrent: 800 }, 0.1)).toBe(false)
    expect(drinkEnemyHeal(m)).toBe(350)
    expect(m.hpCurrent).toBe(650)
    expect(shouldEnemyHeal(m, 0)).toBe(false)
    expect(drinkEnemyHeal(m)).toBe(0)
  })

  it('lists permanent chips, the heal one only while potions remain', () => {
    const m = mon()
    applyEnemyKit(m, {
      buff: { type: 'attack', percent: 10 },
      heals: 1,
      healPercent: 25,
    })
    expect(enemyKitEffects(m).map(e => e.type)).toEqual(['attack', 'heal'])
    drinkEnemyHeal(m)
    expect(enemyKitEffects(m).map(e => e.type)).toEqual(['attack'])
    expect(enemyKitEffects(mon())).toEqual([])
  })
})
