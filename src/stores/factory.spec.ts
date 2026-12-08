import type { DexShlagemon } from '~/type/shlagemon'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { implantBatchCost, implantCost, implantStatPercent } from '~/utils/implants'
import { useFactoryStore } from './factory'

const game = reactive({
  shlagidolar: 0,
  addShlagidolar(amount: number) {
    game.shlagidolar += amount
  },
})
vi.mock('~/stores/game', () => ({
  useGameStore: () => game,
}))
vi.mock('~/stores/shlagedex', () => ({
  useShlagedexStore: () => ({
    maxHp: (mon: DexShlagemon) => Math.round(mon.hp * (1 + implantStatPercent(mon.implants?.vitality) / 100)),
  }),
}))

function mon(): DexShlagemon {
  return { id: 'm1', hp: 1000, hpCurrent: 500 } as DexShlagemon
}

describe('factory store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    game.shlagidolar = 0
  })

  it('refuses a purchase the player cannot pay', () => {
    const store = useFactoryStore()
    const m = mon()
    game.shlagidolar = implantCost(0) - 1
    expect(store.buy(m, 'attack', 1)).toEqual({ ok: false, reason: 'insufficient_funds' })
    expect(m.implants).toBeUndefined()
    expect(game.shlagidolar).toBe(implantCost(0) - 1)
  })

  it('buys one level and records the spend', () => {
    const store = useFactoryStore()
    const m = mon()
    game.shlagidolar = implantCost(0)
    expect(store.buy(m, 'attack', 1)).toMatchObject({ ok: true, levels: 1, level: 1 })
    expect(m.implants).toEqual({ attack: 1 })
    expect(game.shlagidolar).toBe(0)
    expect(store.totalSpent).toBe(implantCost(0))
    expect(store.totalLevels).toBe(1)
  })

  it('buys as many levels as the wallet allows', () => {
    const store = useFactoryStore()
    const m = mon()
    const cost = implantBatchCost(0, 4)
    game.shlagidolar = cost + 10
    expect(store.buy(m, 'crit', 'max')).toMatchObject({ ok: true, levels: 4, cost })
    expect(game.shlagidolar).toBe(10)
  })

  it('keeps the share of HP left when the battery grows', () => {
    const store = useFactoryStore()
    const m = mon()
    game.shlagidolar = implantBatchCost(0, 10)
    store.buy(m, 'vitality', 10)
    expect(m.hpCurrent).toBe(650)
  })
})
