import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { ETRC_FEE, ETRC_HISTORY, ETRC_STEP_MS } from '~/utils/etronCoin'
import { useLootBoxStore } from './lootBox'
import { usePcGamesStore } from './pcGames'

const game = reactive({
  shlagidolar: 10_000,
  addShlagidolar(amount: number) {
    game.shlagidolar += amount
  },
})
vi.mock('~/stores/game', () => ({
  useGameStore: () => game,
}))
vi.mock('~/stores/achievements', () => ({
  notifyAchievement: vi.fn(),
}))

describe('pc games store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    game.shlagidolar = 10_000
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 8, 12))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('pays loot boxes once a day per level', () => {
    const store = usePcGamesStore()
    const lootBox = useLootBoxStore()
    expect(store.winMines('easy', 50)).toMatchObject({ record: true })
    expect(lootBox.count).toBe(1)
    expect(store.winMines('easy', 60)).toEqual({ boxes: [], record: false })
    expect(store.winMines('medium', 90).boxes).toHaveLength(2)
    expect(store.winMines('hard', 90).boxes).toHaveLength(3)
    expect(lootBox.count).toBe(6)
    expect(game.shlagidolar).toBe(10_000)
    vi.setSystemTime(new Date(2026, 11, 9, 8))
    expect(store.winMines('easy', 40)).toMatchObject({ record: true })
    expect(lootBox.count).toBe(7)
    expect(store.minesBest.easy).toBe(40)
  })

  it('keeps the levels of a game and the games apart', () => {
    const store = usePcGamesStore()
    expect(store.rewardAvailable('ricochet', 1)).toBe(true)
    expect(store.winGame('ricochet', 1)).toHaveLength(1)
    expect(store.rewardAvailable('ricochet', 1)).toBe(false)
    expect(store.rewardAvailable('ricochet', 2)).toBe(true)
    expect(store.rewardAvailable('mines', 1)).toBe(true)
    expect(store.winGame('ricochet', 3)).toHaveLength(3)
  })

  it('starts the market with a chart and catches up the time away', () => {
    const store = usePcGamesStore()
    store.syncEtron()
    expect(store.etronHistory).toHaveLength(ETRC_HISTORY)
    const at = store.etronAt
    vi.setSystemTime(Date.now() + 5 * ETRC_STEP_MS)
    store.syncEtron()
    expect(store.etronAt).toBe(at + 5 * ETRC_STEP_MS)
    expect(store.etronHistory).toHaveLength(ETRC_HISTORY)
  })

  it('buys and sells with the fee', () => {
    const store = usePcGamesStore()
    store.syncEtron()
    expect(store.buyEtron(1000)).toBe(true)
    expect(game.shlagidolar).toBe(9000)
    expect(store.etronInvested).toBe(1000)
    const proceeds = store.sellEtron()
    expect(proceeds).toBe(Math.floor(1000 * (1 - ETRC_FEE) ** 2))
    expect(store.etronTokens).toBe(0)
    expect(store.buyEtron(0)).toBe(false)
  })
})
