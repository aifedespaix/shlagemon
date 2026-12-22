/* eslint-disable ts/no-use-before-define */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { useAutoPotionStore } from './autoPotion'

vi.mock('~/modules/i18n', () => ({
  i18n: {
    global: {
      t: (key: string) => key,
    },
  },
}))
const toastWarning = vi.fn()
const toastInfo = vi.fn()
vi.mock('~/modules/toast', () => ({
  toast: {
    warning: (...a: unknown[]) => toastWarning(...a),
    info: (...a: unknown[]) => toastInfo(...a),
  },
}))

interface Fx { type: string, percent: number, expiresAt: number }
const boostAttack = vi.fn((percent: number) => {
  dex.effects.push({ type: 'attack', percent, expiresAt: Date.now() + 600000 })
})
const dex = reactive({
  effects: [] as Fx[],
  boostAttack,
  boostDefense: vi.fn(),
  boostXp: vi.fn(),
  boostVitality: vi.fn(),
  boostCapture: vi.fn(),
})
vi.mock('~/stores/shlagedex', () => ({
  useShlagedexStore: () => dex,
}))

const inventory = reactive({
  items: {} as Record<string, number>,
  remove(id: string, qty = 1) {
    this.items[id] = (this.items[id] || 0) - qty
    if (this.items[id] <= 0)
      delete this.items[id]
  },
})
vi.mock('~/stores/inventory', () => ({
  useInventoryStore: () => inventory,
}))

describe('autoPotion store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    dex.effects.splice(0)
    inventory.items = {}
    vi.clearAllMocks()
  })

  it('drinks one potion immediately when arming a stat with no active effect', () => {
    inventory.items['super-attack-potion'] = 2
    const auto = useAutoPotionStore()
    auto.setTier('attack', 25)
    expect(boostAttack).toHaveBeenCalledWith(25, expect.anything(), expect.anything())
    expect(inventory.items['super-attack-potion']).toBe(1)
    expect(auto.tiers.attack).toBe(25)
  })

  it('does not drink when an effect is already running', () => {
    inventory.items['super-attack-potion'] = 2
    dex.effects.push({ type: 'attack', percent: 25, expiresAt: Date.now() + 5000 })
    const auto = useAutoPotionStore()
    auto.setTier('attack', 25)
    expect(boostAttack).not.toHaveBeenCalled()
    expect(inventory.items['super-attack-potion']).toBe(2)
  })

  it('renews with the same tier once the effect has ended', () => {
    inventory.items['super-attack-potion'] = 2
    inventory.items['attack-potion'] = 5
    const auto = useAutoPotionStore()
    dex.effects.push({ type: 'attack', percent: 25, expiresAt: Date.now() + 5000 })
    auto.setTier('attack', 25)
    dex.effects.splice(0)
    auto.tick()
    expect(boostAttack).toHaveBeenCalledWith(25, expect.anything(), expect.anything())
    expect(inventory.items['super-attack-potion']).toBe(1)
    expect(inventory.items['attack-potion']).toBe(5)
  })

  it('groups several renewals of one tick into a single toast', () => {
    inventory.items['super-attack-potion'] = 3
    inventory.items['super-defense-potion'] = 3
    const auto = useAutoPotionStore()
    dex.effects.push({ type: 'attack', percent: 25, expiresAt: Date.now() + 5000 })
    dex.effects.push({ type: 'defense', percent: 25, expiresAt: Date.now() + 5000 })
    auto.setTier('attack', 25)
    auto.setTier('defense', 25)
    dex.effects.splice(0)
    auto.tick()
    expect(toastInfo).toHaveBeenCalledTimes(1)
    expect(toastInfo.mock.calls[0][0]).toBe('stores.autoPotion.renewedMany')
  })

  it('keeps the tier and warns only once when the stock is empty', () => {
    const auto = useAutoPotionStore()
    dex.effects.push({ type: 'attack', percent: 25, expiresAt: Date.now() + 5000 })
    auto.setTier('attack', 25)
    dex.effects.splice(0)
    auto.tick()
    auto.tick()
    auto.tick()
    expect(auto.tiers.attack).toBe(25)
    expect(auto.isWaiting('attack')).toBe(true)
    expect(toastWarning).toHaveBeenCalledTimes(1)
    expect(boostAttack).not.toHaveBeenCalled()
  })

  it('resumes by itself once a potion of the tier is owned again', () => {
    const auto = useAutoPotionStore()
    auto.setTier('attack', 25)
    expect(auto.isWaiting('attack')).toBe(true)
    inventory.items['super-attack-potion'] = 1
    auto.tick()
    expect(boostAttack).toHaveBeenCalledWith(25, expect.anything(), expect.anything())
    expect(auto.isWaiting('attack')).toBe(false)
  })

  it('warns again after a restock followed by a new shortage', () => {
    inventory.items['super-attack-potion'] = 1
    const auto = useAutoPotionStore()
    auto.setTier('attack', 25)
    dex.effects.splice(0)
    auto.tick()
    expect(toastWarning).toHaveBeenCalledTimes(1)
    inventory.items['super-attack-potion'] = 1
    auto.tick()
    dex.effects.splice(0)
    auto.tick()
    expect(toastWarning).toHaveBeenCalledTimes(2)
  })

  it('keeps a chosen tier without stock instead of falling back to the running one', () => {
    inventory.items['attack-potion'] = 3
    const auto = useAutoPotionStore()
    dex.effects.push({ type: 'attack', percent: 10, expiresAt: Date.now() + 5000 })
    auto.setTier('attack', 10)
    auto.setTier('attack', 50)
    auto.tick()
    expect(auto.tiers.attack).toBe(50)
    dex.effects.splice(0)
    auto.tick()
    expect(auto.tiers.attack).toBe(50)
    expect(inventory.items['attack-potion']).toBe(3)
    expect(boostAttack).not.toHaveBeenCalled()
    inventory.items['hyper-attack-potion'] = 1
    auto.tick()
    expect(boostAttack).toHaveBeenCalledWith(50, expect.anything(), expect.anything())
  })

  it('sets every stat to one tier with a single notification', () => {
    inventory.items['super-attack-potion'] = 2
    inventory.items['super-defense-potion'] = 2
    const auto = useAutoPotionStore()
    auto.setAllTiers(25)
    expect(auto.commonTier).toBe(25)
    expect(auto.activeCount).toBe(5)
    expect(toastInfo).toHaveBeenCalledTimes(1)
    expect(toastWarning).toHaveBeenCalledTimes(1)
    auto.setAllTiers(null)
    expect(auto.commonTier).toBeNull()
    expect(auto.activeCount).toBe(0)
  })

  it('leaves potions set aside for the abbot and only drinks the surplus', () => {
    inventory.items['super-attack-potion'] = 2
    const auto = useAutoPotionStore()
    auto.hold('super-attack-potion', 2)
    auto.setTier('attack', 25)
    auto.tick()
    expect(boostAttack).not.toHaveBeenCalled()
    expect(toastWarning).not.toHaveBeenCalled()
    inventory.items['super-attack-potion'] = 3
    auto.tick()
    expect(inventory.items['super-attack-potion']).toBe(2)
  })

  it('drinks them again once released or when the wanted list has changed', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 1, 1))
    inventory.items['super-attack-potion'] = 1
    const auto = useAutoPotionStore()
    auto.hold('super-attack-potion', 2)
    expect(auto.heldQty('super-attack-potion')).toBe(2)
    vi.setSystemTime(new Date(2026, 0, 1, 13))
    expect(auto.heldQty('super-attack-potion')).toBe(0)
    auto.hold('super-attack-potion', 2)
    auto.release('super-attack-potion')
    auto.setTier('attack', 25)
    expect(boostAttack).toHaveBeenCalled()
    vi.useRealTimers()
  })
})
