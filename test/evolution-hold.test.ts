import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/stores/dialog', () => ({
  useDialogStore: () => ({ isDialogVisible: false }),
}))

describe('evolution hold', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('ne retient pas l\'évolution pendant les combats sauvages', () => {
    const evo = useEvolutionStore()
    const panel = useMainPanelStore()
    panel.current = 'battle'
    const mon = {
      id: 'a',
      base: { name: 'x' },
    } as any
    expect(evo.holdIfBusy(mon, async () => {})).toBe(false)
  })

  it('retient l\'évolution pendant un combat de dresseur', () => {
    const evo = useEvolutionStore()
    const panel = useMainPanelStore()
    panel.current = 'trainerBattle'
    const mon = {
      id: 'a',
      base: { name: 'x' },
    } as any
    expect(evo.holdIfBusy(mon, async () => {})).toBe(true)
    expect(evo.heldCount).toBe(1)
  })
})
