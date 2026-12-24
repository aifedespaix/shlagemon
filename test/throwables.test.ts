import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { throwables } from '../src/data/items/throwables'
import { useInventoryStore } from '../src/stores/inventory'
import { THROW_COOLDOWN, useThrowStore } from '../src/stores/throwables'
import { useWorkbenchStore } from '../src/stores/workbench'

const byKind = Object.fromEntries(throwables.map(t => [t.kind, t]))

describe('objets à lancer', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('fait cinq objets avec trois potions hyper identiques', () => {
    const inventory = useInventoryStore()
    inventory.add('hyper-attack-potion', 4)
    expect(useWorkbenchStore().forge('hyper-attack-potion').kind).toBe('forged')
    expect(inventory.items['throw-grenade']).toBe(5)
    expect(inventory.items['hyper-attack-potion']).toBe(1)
    expect(useWorkbenchStore().forge('hyper-attack-potion').kind).toBe('empty')
  })

  it('impose la recharge et refuse le cumul', () => {
    vi.useFakeTimers()
    const inventory = useInventoryStore()
    const store = useThrowStore()
    inventory.add('throw-lid', 3)
    expect(store.use(byKind.lid)).toBe(true)
    expect(store.use(byKind.lid)).toBe(false)
    vi.advanceTimersByTime(THROW_COOLDOWN * 1000)
    expect(store.cooldown).toBe(0)
    expect(store.use(byKind.lid)).toBe(false)
    expect(inventory.items['throw-lid']).toBe(2)
    vi.useRealTimers()
  })

  it('amortit deux coups puis laisse 1 PV', () => {
    const store = useThrowStore()
    store.shield = 2
    store.kebab = true
    expect(store.absorb(50, 100)).toBe(25)
    expect(store.absorb(50, 100)).toBe(25)
    expect(store.absorb(50, 100)).toBe(50)
    expect(store.absorb(500, 100)).toBe(99)
    expect(store.absorb(500, 100)).toBe(500)
  })

  it('protège le Shlagémon du dresseur, sans que les tapes usent son Couvercle', () => {
    const store = useThrowStore()
    store.foeShield = { id: 'a', hits: 1 }
    expect(store.foeAbsorb('b', 40, 100)).toBe(40)
    expect(store.foeAbsorb('a', 40, 100, false)).toBe(20)
    expect(store.foeAbsorb('a', 40, 100)).toBe(20)
    expect(store.foeAbsorb('a', 40, 100)).toBe(40)
    store.foeKebab = 'a'
    expect(store.foeAbsorb('a', 500, 100)).toBe(99)
    expect(store.foeAbsorb('a', 500, 100)).toBe(500)
  })

  it('ne renforce que l’ennemi visé', () => {
    vi.useFakeTimers()
    useInventoryStore().add('throw-net')
    const store = useThrowStore()
    store.use(byKind.net, 'a')
    expect(store.captureFactor('a')).toBeGreaterThan(1)
    expect(store.captureFactor('b')).toBe(1)
    vi.useRealTimers()
  })
})
