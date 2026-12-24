import { describe, expect, it } from 'vitest'
import { HIT_VARIANTS, hitSfxFor, isHitSfx, nextVariant } from '~/utils/hitSfx'

describe('hitSfxFor', () => {
  it('gives each outcome its own sound, critical first', () => {
    expect(hitSfxFor('player', { damage: 10, effect: 'normal', crit: 'normal' })).toBe('playerAttack')
    expect(hitSfxFor('player', { damage: 10, effect: 'super', crit: 'weak' })).toBe('playerStrong')
    expect(hitSfxFor('enemy', { damage: 10, effect: 'not', crit: 'normal' })).toBe('enemyWeak')
    expect(hitSfxFor('enemy', { damage: 10, effect: 'normal', crit: 'weak' })).toBe('enemyWeak')
    expect(hitSfxFor('enemy', { damage: 10, effect: 'not', crit: 'critical' })).toBe('enemyCrit')
    expect(hitSfxFor('player', { damage: 0, effect: 'super', crit: 'critical' })).toBe('hitMiss')
    expect(isHitSfx(hitSfxFor('enemy', { damage: 1, effect: 'super', crit: 'normal' }))).toBe(true)
  })
})

describe('nextVariant', () => {
  it('never repeats the previous variant and reaches them all', () => {
    const count = HIT_VARIANTS.player.length
    const seen = new Set<number>()
    let last = nextVariant('player')
    for (let i = 0; i < 200; i++) {
      const next = nextVariant('player')
      expect(next).not.toBe(last)
      expect(next).toBeLessThan(count)
      seen.add(next)
      last = next
    }
    expect(seen.size).toBe(count)
  })
})
