import type { ItemId } from '../src/data/items'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { allItems } from '../src/data/items'
import { allShlagemons } from '../src/data/shlagemons'
import { useArenaStore } from '../src/stores/arena'
import { useInventoryStore } from '../src/stores/inventory'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { xpRewardForLevel } from '../src/utils/dexFactory'

const arenaData = { id: 'a', level: 10, lineup: [] } as any

describe('arena : potions en pause', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
  })
  afterEach(() => vi.useRealTimers())

  function setup() {
    const dex = useShlagedexStore()
    const arena = useArenaStore()
    const mon = dex.createShlagemon(allShlagemons[0])
    dex.activeShlagemon = mon
    return { dex, arena, mon }
  }

  it('neutralise les bonus sans supprimer l\'effet', () => {
    const { dex, arena, mon } = setup()
    dex.boostAttack(50)
    dex.boostXp(25)
    const normal = dex.effectiveAttack(mon)
    const base = xpRewardForLevel(10)
    expect(normal).toBeGreaterThan(Math.round(mon.attack))
    arena.setArena(arenaData)
    expect(dex.effectiveAttack(mon)).toBe(Math.round(mon.attack))
    expect(dex.xpGainForLevel(10)).toBe(base)
    expect(dex.effects).toHaveLength(2)
    arena.reset()
    expect(dex.effectiveAttack(mon)).toBe(normal)
    expect(dex.xpGainForLevel(10)).toBeGreaterThan(base)
  })

  it('gèle la durée et la rend à la sortie', () => {
    const { dex, arena } = setup()
    dex.boostDefense(10)
    const before = dex.effects[0].expiresAt - Date.now()
    arena.setArena(arenaData)
    vi.advanceTimersByTime(20 * 60 * 1000)
    expect(dex.effects).toHaveLength(1)
    arena.reset()
    expect(dex.effects).toHaveLength(1)
    expect(dex.effects[0].expiresAt - Date.now()).toBeGreaterThan(before - 1000)
    vi.advanceTimersByTime(before + 1000)
    expect(dex.effects).toHaveLength(0)
  })

  it('garde la potion dans le sac si on la boit en arène', () => {
    const { dex, arena } = setup()
    const inv = useInventoryStore()
    arena.setArena(arenaData)
    expect(dex.effectsSuspended).toBe(true)
    const id = allItems.find(i => i.type === 'attack')!.id as ItemId
    inv.add(id)
    expect(inv.useItem(id)).toBe(false)
    expect(inv.items[id]).toBe(1)
    expect(dex.effects).toHaveLength(0)
  })

  it('refuse aussi les potions de soin', () => {
    const { dex, arena, mon } = setup()
    const inv = useInventoryStore()
    arena.setArena(arenaData)
    const id = allItems.find(i => i.type === 'heal' && i.category === 'battle')!.id as ItemId
    inv.add(id)
    mon.hpCurrent = 1
    expect(inv.useItem(id, mon)).toBe(false)
    expect(inv.items[id]).toBe(1)
    expect(mon.hpCurrent).toBe(1)
    arena.reset()
    expect(dex.effectsSuspended).toBe(false)
    expect(inv.useItem(id, mon)).toBe(true)
  })
})
