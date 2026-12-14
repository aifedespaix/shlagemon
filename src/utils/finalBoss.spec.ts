import { describe, expect, it } from 'vitest'
import { allShlagemons } from '~/data/shlagemons'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { BOSS_MULTIPLIER_MAX } from '~/utils/combat'
import {
  buildFinalBossQueue,
  createFinalBossEnemy,
  FINAL_BOSS_CHECKPOINT_EVERY,
  finalBossDamageMultiplier,
  lastCheckpoint,
  pickBossReplacement,
} from './finalBoss'

describe('finalBoss', () => {
  it('queues the whole dex, legendaries last, then Merdant', () => {
    const queue = buildFinalBossQueue(allShlagemons)
    expect(queue).toHaveLength(allShlagemons.length + 1)
    expect(queue.at(-1)).toBe('prof-merdant')
    const firstLegendary = queue.findIndex(id => allShlagemons.find(b => b.id === id)?.speciality === 'legendary')
    expect(queue.slice(firstLegendary, -1).every(id => allShlagemons.find(b => b.id === id)?.speciality === 'legendary')).toBe(true)
    expect(new Set(queue).size).toBe(queue.length)
  })

  it('creates shiny 200/200 enemies with a kit', () => {
    const base = allShlagemons[0]
    const enemy = createFinalBossEnemy(base, () => 0.1)
    expect(enemy.lvl).toBe(200)
    expect(enemy.rarity).toBe(200)
    expect(enemy.isShiny).toBe(true)
    expect(enemy.hpCurrent).toBe(enemy.hp)
    expect(enemy.kit?.heals).toBeGreaterThan(0)
  })

  it('calibrates the boss multiplier on a mirror duel, within the cap', () => {
    const m = finalBossDamageMultiplier()
    expect(m).toBeGreaterThan(1)
    expect(m).toBeLessThanOrEqual(BOSS_MULTIPLIER_MAX)
  })

  it('saves every 25 wins', () => {
    expect(lastCheckpoint(0)).toBe(0)
    expect(lastCheckpoint(24)).toBe(0)
    expect(lastCheckpoint(FINAL_BOSS_CHECKPOINT_EVERY)).toBe(25)
    expect(lastCheckpoint(77)).toBe(75)
  })

  it('replaces a fallen Shlagémon with the best type matchup', () => {
    const t = shlagemonTypes
    const pick = pickBossReplacement([
      {
        id: 'fire',
        types: [t.feu.id],
        power: 100,
      },
      {
        id: 'water',
        types: [t.eau.id],
        power: 100,
      },
    ], [t.feu.id])
    expect(pick).toBe('water')
    expect(pickBossReplacement([], [t.feu.id])).toBeNull()
  })
})
