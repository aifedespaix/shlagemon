import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useShlagedexStore } from '../src/stores/shlagedex'

// Le calcul attendu part des stats de base : sans tirage individuel (voir genes.spec).
vi.mock('../src/utils/genes', async importOriginal => ({
  ...await importOriginal<typeof import('../src/utils/genes')>(),
  rollGenes: () => ({ hp: 0, attack: 0, defense: 0 }),
}))

describe('potion timer', () => {
  it('extends and replaces potion effects', () => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    const dex = useShlagedexStore()
    const mon = dex.createShlagemon(carapouffe)
    dex.setActiveShlagemon(mon)

    dex.boostDefense(10)
    expect(dex.effects.length).toBe(1)
    const firstExpire = dex.effects[0].expiresAt
    vi.advanceTimersByTime(60_000)
    dex.boostDefense(10)
    expect(dex.effects[0].expiresAt).toBe(firstExpire + 600_000)

    const baseDefense = mon.baseStats.defense
    dex.boostDefense(25)
    expect(dex.effects.length).toBe(1)
    expect(dex.effects[0].percent).toBe(25)
    expect(dex.effectiveDefense(mon)).toBe(Math.floor(baseDefense * (1 + 25 / 100)))

    vi.advanceTimersByTime(600_000)
    vi.runOnlyPendingTimers()
    expect(dex.effects.length).toBe(0)
    expect(dex.effectiveDefense(mon)).toBe(baseDefense)
    vi.useRealTimers()
  })
})
