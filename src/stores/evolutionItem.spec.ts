import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const evolveWithItem = vi.fn()
const remove = vi.fn()
const markUsed = vi.fn()
const items: Record<string, number> = {}

vi.mock('~/stores/shlagedex', () => ({
  useShlagedexStore: () => ({ shlagemons: [], evolveWithItem }),
}))
vi.mock('~/stores/inventory', () => ({
  useInventoryStore: () => ({ items, remove }),
}))
vi.mock('~/stores/itemUsage', () => ({
  useItemUsageStore: () => ({ markUsed }),
}))

describe('evolutionItem.evolveWith', () => {
  const stone = { id: 'stone', name: 'stone', description: '' } as any
  const mon = { id: 'm' } as any

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(items)) delete items[k]
  })

  it('refuse sans stock', async () => {
    const { useEvolutionItemStore } = await import('./evolutionItem')
    expect(await useEvolutionItemStore().evolveWith(mon, stone)).toBe(false)
    expect(evolveWithItem).not.toHaveBeenCalled()
  })

  it('consomme l\'objet quand l\'évolution est acceptée', async () => {
    items.stone = 1
    evolveWithItem.mockResolvedValue(true)
    const { useEvolutionItemStore } = await import('./evolutionItem')
    expect(await useEvolutionItemStore().evolveWith(mon, stone)).toBe(true)
    expect(remove).toHaveBeenCalledWith('stone')
    expect(markUsed).toHaveBeenCalledWith('stone')
  })

  it('garde l\'objet si l\'évolution est refusée', async () => {
    items.stone = 1
    evolveWithItem.mockResolvedValue(false)
    const { useEvolutionItemStore } = await import('./evolutionItem')
    expect(await useEvolutionItemStore().evolveWith(mon, stone)).toBe(false)
    expect(remove).not.toHaveBeenCalled()
  })
})
