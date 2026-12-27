import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pikachiant } from '../src/data/shlagemons/15-20/pikachiant'
import { useAchievementsStore } from '../src/stores/achievements'
import { dojoTrainingCost, useDojoStore } from '../src/stores/dojo'
import { useGameStore } from '../src/stores/game'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { applyCurrentStats, applyStats } from '../src/utils/dexFactory'

describe('dojo store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('computes cost correctly', () => {
    // Zone 85 : une victoire rapporte 2^17. Le premier point coûte 2 victoires, le 99e en coûte 60.
    expect(dojoTrainingCost(1, 1, 85)).toBe(2 * 2 ** 17)
    expect(dojoTrainingCost(99, 1, 85)).toBe(60 * 2 ** 17)
    expect(dojoTrainingCost(50, 0, 85)).toBe(0)
  })

  it('starts, completes and collects a training job', () => {
    const game = useGameStore()
    game.addShlagidolar(200000000)
    const dex = useShlagedexStore()
    const mon = dex.createShlagemon(pikachiant)
    const dojo = useDojoStore()
    const result = dojo.startTraining(mon.id, mon.rarity, 1)
    expect(result.ok).toBe(true)
    expect(mon.busy).toBe(true)
    const job = dojo.getJob(mon.id)
    expect(job).not.toBeNull()
    if (job)
      job.endsAt = Date.now() - 1
    dojo.now = Date.now()
    const before = mon.rarity
    const completed = dojo.completeIfDue(mon.id)
    expect(completed).toBe(true)
    expect(mon.rarity).toBe(before)
    expect(mon.busy).toBe(true)
    const collected = dojo.collect(mon.id)
    expect(collected).toBe(true)
    expect(mon.rarity).toBe(before + 1)
    expect(mon.busy).toBe(false)
  })

  it('recomputes stats after collecting a rarity increase', () => {
    const game = useGameStore()
    game.addShlagidolar(200000000)
    const dex = useShlagedexStore()
    const mon = dex.createShlagemon(pikachiant)
    mon.rarity = 10
    applyStats(mon)
    applyCurrentStats(mon)
    const initialBaseHp = mon.baseStats.hp
    const initialHp = mon.hp
    const dojo = useDojoStore()
    const result = dojo.startTraining(mon.id, mon.rarity, 10)
    expect(result.ok).toBe(true)
    const job = dojo.getJob(mon.id)
    expect(job).not.toBeNull()
    if (job)
      job.endsAt = Date.now() - 1
    dojo.now = Date.now()
    dojo.completeIfDue(mon.id)
    expect(dojo.collect(mon.id)).toBe(true)
    expect(mon.rarity).toBe(20)
    expect(mon.baseStats.hp).toBeGreaterThan(initialBaseHp)
    expect(mon.hp).toBeGreaterThan(initialHp)
    expect(mon.hpCurrent).toBe(dex.maxHp(mon))
  })

  it('lets a maxed Shlagémon train for show, counting without changing its rarity', () => {
    const game = useGameStore()
    game.addShlagidolar(200000000)
    const dex = useShlagedexStore()
    const mon = dex.createShlagemon(pikachiant)
    mon.rarity = 100
    const dojo = useDojoStore()
    expect(dojo.startTraining(mon.id, mon.rarity, 0).ok).toBe(true)
    const job = dojo.getJob(mon.id)!
    expect(job.points).toBe(0)
    expect(job.endsAt - job.startedAt).toBe(60_000)
    dojo.now = job.endsAt = Date.now()
    dojo.completeIfDue(mon.id)
    expect(dojo.collect(mon.id)).toBe(true)
    expect(mon.rarity).toBe(100)
    expect(useAchievementsStore().counters.tallies.dojo).toBe(1)
  })

  it('tweaks one stat roll of a finished Shlagémon, up to the natural maximum', () => {
    const game = useGameStore()
    game.addShlagidolar(200000000)
    const dex = useShlagedexStore()
    const mon = dex.createShlagemon(pikachiant)
    mon.genes = { hp: 4, attack: -5, defense: 5 }
    const dojo = useDojoStore()
    mon.rarity = 200
    mon.lvl = 199
    expect(dojo.startRetouch(mon.id, 'hp').ok).toBe(false)
    mon.lvl = 200
    expect(dojo.startRetouch(mon.id, 'defense').ok).toBe(false)
    expect(dojo.startRetouch(mon.id, 'hp').ok).toBe(true)
    const job = dojo.getJob(mon.id)!
    expect(job.endsAt - job.startedAt).toBe(10 * 60_000)
    dojo.now = job.endsAt = Date.now()
    dojo.completeIfDue(mon.id)
    expect(dojo.collect(mon.id)).toBe(true)
    expect(mon.genes).toEqual({ hp: 5, attack: -5, defense: 5 })
    expect(mon.rarity).toBe(200)
  })

  it('updates remaining time as time elapses', () => {
    vi.useFakeTimers()
    const game = useGameStore()
    game.addShlagidolar(200000000)
    const dex = useShlagedexStore()
    const mon = dex.createShlagemon(pikachiant)
    const dojo = useDojoStore()
    dojo.startTraining(mon.id, mon.rarity, 1)
    const first = dojo.remainingMs(mon.id)
    vi.advanceTimersByTime(2000)
    const later = dojo.remainingMs(mon.id)
    expect(later).toBeLessThan(first)
    vi.useRealTimers()
  })
})
