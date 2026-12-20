import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { BELT_RESPEC_COST, beltSpecRank, beltSpecValue, tenacityPoints } from '~/data/beltSpecs'
import { useGameStore } from '~/stores/game'
import { useResistanceStore } from '~/stores/resistance'

describe('belt specs', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('ranks by level', () => {
    expect([4, 5, 9, 10].map(beltSpecRank)).toEqual([0, 1, 1, 2])
    expect(beltSpecValue('hunter', 0)).toBe(1)
    expect(beltSpecValue('thrifty', 2)).toBe(30)
  })

  it('caps tenacity', () => {
    expect(tenacityPoints(2)).toBe(1)
    expect(tenacityPoints(99)).toBe(2.5)
  })

  it('first spec is free, change costs pure schlags', () => {
    const r = useResistanceStore()
    const game = useGameStore()
    r.beltBought = true
    expect(r.chooseSpec('hunter')).toBe(false)
    r.beltLevel = 5
    expect(r.chooseSpec('hunter')).toBe(true)
    expect(r.ultraFactor).toBe(1.25)
    expect(r.chooseSpec('thrifty')).toBe(false)
    game.shlagpur = BELT_RESPEC_COST
    expect(r.chooseSpec('thrifty')).toBe(true)
    expect(game.shlagpur).toBe(0)
    expect(r.ultraFactor).toBe(1)
    r.beltLevel = 10
    expect(r.refundPct).toBe(30)
  })

  it('tenacity is per enemy and bounded by the 25 % cap', () => {
    const r = useResistanceStore()
    r.beltBought = true
    r.recordMasterFail('a')
    r.recordMasterFail('a')
    expect(r.tenacityFor('a')).toBe(1)
    expect(r.tenacityFor('b')).toBe(0)
    r.recordMasterFail('b')
    expect(r.tenacityFor('b')).toBe(0.5)
  })
})
