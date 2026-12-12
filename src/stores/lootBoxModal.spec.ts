import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLootBoxStore } from './lootBox'
import { useLootBoxModalStore } from './lootBoxModal'

vi.stubGlobal('useLootBoxStore', useLootBoxStore)
vi.stubGlobal('useInventoryStore', () => ({
  add: vi.fn(),
  list: [],
}))
vi.stubGlobal('useShlagedexStore', () => ({ highestLevel: 1 }))
vi.stubGlobal('useZoneAccess', () => ({
  canAccess: () => false,
}))
vi.stubGlobal('useGameStore', () => ({
  addShlagidolar: vi.fn(),
  addShlagidiamond: vi.fn(),
  addShlagpur: vi.fn(),
}))

describe('lootBoxModal store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('ouvre la fenêtre sur une boîte en attente', () => {
    const loot = useLootBoxStore()
    const modal = useLootBoxModalStore()
    const id = loot.grant('normal', 'debug')!
    expect(modal.openBox(id)).toBe(true)
    expect(modal.isVisible).toBe(true)
  })

  it('refuse une boîte déjà ouverte : plus de fenêtre vide avec un bouton Ouvrir', () => {
    const loot = useLootBoxStore()
    const modal = useLootBoxModalStore()
    const id = loot.grant('normal', 'debug')!
    loot.open(id, () => 0.5)
    expect(modal.openBox(id)).toBe(false)
    expect(modal.isVisible).toBe(false)
  })
})
