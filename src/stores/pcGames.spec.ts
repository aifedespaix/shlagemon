import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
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
})
