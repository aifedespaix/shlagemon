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

describe('pause pendant l\'évolution', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('bloque le jeu tant qu\'une évolution ou une scène est ouverte', async () => {
    const evo = useEvolutionStore()
    expect(evo.blocking).toBe(false)
    void evo.requestEvolution({
      id: 'a',
      base: { name: 'x' },
    } as any, { id: 'b' } as any)
    expect(evo.blocking).toBe(true)
    let calm = false
    void evo.waitCalm().then(() => (calm = true))
    evo.accept()
    await Promise.resolve()
    expect(evo.blocking).toBe(true)
    expect(calm).toBe(false)
    evo.endScene()
    await new Promise(r => setTimeout(r))
    expect(calm).toBe(true)
  })
})
