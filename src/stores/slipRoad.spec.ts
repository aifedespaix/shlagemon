import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { allShlagemons } from '~/data/shlagemons'
import { slipListings } from '~/data/slipRoad'
import { applySlipEffect } from '~/utils/slipEffects'
import { useShlagedexStore } from './shlagedex'
import { useSlipRoadStore } from './slipRoad'

const bases = allShlagemons.filter(m => m.id !== 'wem')

describe('slip road store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('removes the Shlagémon and gives the reward in one go', () => {
    const dex = useShlagedexStore()
    const a = dex.createShlagemon(bases[0])
    const b = dex.createShlagemon(bases[1])
    const slip = useSlipRoadStore()
    const result = slip.trade('stone', [a.id])
    expect(result.ok).toBe(true)
    expect(dex.shlagemons.map(m => m.id)).toEqual([b.id])
    expect(slip.deposits).toHaveLength(1)
    expect(slip.left(slipListings.find(l => l.id === 'stone')!)).toBe(4)
  })

  it('never takes the last Shlagémon', () => {
    const dex = useShlagedexStore()
    const a = dex.createShlagemon(bases[0])
    const slip = useSlipRoadStore()
    expect(slip.trade('stone', [a.id])).toEqual({ ok: false, reason: 'needMore' })
    expect(dex.shlagemons).toHaveLength(1)
  })

  it('refuses a Shlagémon that does not fit the price', () => {
    const dex = useShlagedexStore()
    const a = dex.createShlagemon(bases[0])
    dex.createShlagemon(bases[1])
    a.rarity = 5
    const slip = useSlipRoadStore()
    expect(slip.trade('berserk', [a.id])).toEqual({ ok: false, reason: 'rule' })
    expect(dex.shlagemons).toHaveLength(2)
  })

  it('swaps the strongest for the Wem, at level 1', () => {
    const dex = useShlagedexStore()
    const a = dex.createShlagemon(bases[0])
    const b = dex.createShlagemon(bases[1])
    a.attack = 10
    b.attack = 999
    const slip = useSlipRoadStore()
    expect(slip.trade('wem', [a.id])).toEqual({ ok: false, reason: 'rule' })
    expect(slip.trade('wem', [b.id]).ok).toBe(true)
    const wem = dex.shlagemons.find(m => m.base.id === 'wem')
    expect(wem?.lvl).toBe(1)
    expect(slip.trade('wem', [a.id])).toEqual({ ok: false, reason: 'hasWem' })
  })

  it('shows the missing-person notice only the next day, once', () => {
    const dex = useShlagedexStore()
    const a = dex.createShlagemon(bases[0])
    dex.createShlagemon(bases[1])
    const slip = useSlipRoadStore()
    const now = Date.now()
    slip.trade('stone', [a.id], now)
    expect(slip.dueWanted(now + 3_600_000)).toHaveLength(0)
    const due = slip.dueWanted(now + 21 * 3_600_000)
    expect(due).toHaveLength(1)
    slip.markWantedShown(due[0].id)
    expect(slip.dueWanted(now + 48 * 3_600_000)).toHaveLength(0)
  })
})

describe('slip road scams', () => {
  it('sets attack and defense to 1 for good, even after a recompute', () => {
    const dex = useShlagedexStore()
    setActivePinia(createPinia())
    const mon = useShlagedexStore().createShlagemon(bases[0])
    void dex
    mon.lvl = 50
    expect(applySlipEffect('slip-berserk', mon)).toBe('attack')
    expect(mon.attack).toBe(1)
    expect(applySlipEffect('slip-shield', mon)).toBe('defense')
    expect(mon.defense).toBe(1)
  })

  it('sends the level and the rarity back to 1', () => {
    const mon = useShlagedexStore().createShlagemon(bases[0])
    mon.lvl = 63
    mon.rarity = 70
    applySlipEffect('slip-prodige', mon)
    expect(mon.lvl).toBe(1)
    applySlipEffect('slip-cert', mon)
    expect(mon.rarity).toBe(1)
  })

  it('exhausts or freezes for a day', () => {
    const mon = useShlagedexStore().createShlagemon(bases[0])
    const now = 1_000_000
    applySlipEffect('slip-rest', mon, now)
    expect(mon.exhaustedUntil).toBe(now + 86_400_000)
    applySlipEffect('slip-xp', mon, now)
    expect(mon.xpFrozenUntil).toBe(now + 86_400_000)
  })
})
