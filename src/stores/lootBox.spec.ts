import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { floorIndexes } from '~/utils/lootFloor'
import { useLootBoxStore } from './lootBox'

const add = vi.fn()
const addShlagidolar = vi.fn()
vi.mock('./inventory', () => ({
  useInventoryStore: () => ({ add, list: [] }),
}))
vi.mock('./game', () => ({
  useGameStore: () => ({
    addShlagidolar,
    addShlagidiamond: vi.fn(),
    addShlagpur: vi.fn(),
  }),
}))
vi.stubGlobal('useInventoryStore', () => ({ add, list: [] }))
vi.stubGlobal('useShlagedexStore', () => ({ highestLevel: 1 }))
vi.stubGlobal('useZoneAccess', () => ({
  canAccess: () => false,
}))
vi.stubGlobal('useGameStore', () => ({
  addShlagidolar,
  addShlagidiamond: vi.fn(),
  addShlagpur: vi.fn(),
}))

describe('lootBox store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    add.mockClear()
    addShlagidolar.mockClear()
  })

  it('grant ajoute une boîte et refuse un doublon de clé', () => {
    const store = useLootBoxStore()
    expect(store.grant('rare', 'arena', 'arena40:first')).toBeTruthy()
    expect(store.grant('rare', 'arena', 'arena40:first')).toBeNull()
    expect(store.count).toBe(1)
    expect(store.grant('rare', 'bar')).toBeTruthy()
    expect(store.count).toBe(2)
  })

  it('open applique les gains une seule fois et retire la boîte', () => {
    const store = useLootBoxStore()
    const id = store.grant('normal', 'debug')!
    const gifts = store.open(id, () => 0.5)!
    expect(gifts).toHaveLength(2)
    expect(add.mock.calls.length + addShlagidolar.mock.calls.length).toBe(2)
    expect(store.count).toBe(0)
    expect(store.lastOpening?.gifts).toEqual(gifts)
    expect(store.open(id)).toBeNull()
    expect(add.mock.calls.length + addShlagidolar.mock.calls.length).toBe(2)
  })

  it('openAll ouvre toutes les boîtes et garde le détail', () => {
    const store = useLootBoxStore()
    store.grant('normal', 'debug')
    store.grant('rare', 'debug')
    const done = store.openAll(() => 0.5)!
    expect(done.map(d => d.tier)).toEqual(['normal', 'rare'])
    expect(store.count).toBe(0)
    expect(store.lastBatch).toEqual(done)
    expect(store.openAll()).toBeNull()
  })

  it('open applique le plancher de palier', () => {
    const store = useLootBoxStore()
    store.open(store.grant('normal', 'debug')!, () => 0, floorIndexes(['hyper-potion']))
    // Le plancher d'un cadeau normal s'arrête à « super » : « hyper » est réservé à l'épique.
    expect(add.mock.calls[0][0]).toBe('super-potion')
  })

  it('open met à jour la pitié', () => {
    const store = useLootBoxStore()
    store.open(store.grant('normal', 'debug')!, () => 0)
    expect(store.pity.epic).toBe(1)
  })
})
