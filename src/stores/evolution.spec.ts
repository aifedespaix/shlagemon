import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useEvolutionStore } from './evolution'

vi.mock('~/stores/audio', () => ({
  useAudioStore: () => ({
    playSfx: vi.fn(),
  }),
}))

function mon(id: string): any {
  return {
    id,
    allowEvolution: true,
    base: { id: 'a', name: 'a' },
  }
}
const to: any = { id: 'b', name: 'b' }

describe('evolution queue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('useAudioStore', () => ({
      playSfx: vi.fn(),
    }))
  })

  it('shows every request one after the other, accepting one never cancels the others', async () => {
    const store = useEvolutionStore()
    const results = [1, 2, 3].map(i => store.requestEvolution(mon(`m${i}`), to))
    expect(store.total).toBe(3)
    expect(store.position).toBe(1)
    expect(store.pending?.mon.id).toBe('m1')
    store.accept()
    expect(store.pending?.mon.id).toBe('m2')
    expect(store.position).toBe(2)
    store.reject()
    expect(store.pending?.mon.id).toBe('m3')
    store.accept()
    expect(await Promise.all(results)).toEqual([true, false, true])
    expect(store.isVisible).toBe(false)
    expect(store.total).toBe(0 + 0)
  })

  it('freezes the series counter in the scene, even after the queue has emptied', () => {
    const store = useEvolutionStore()
    ;[1, 2, 3].forEach(i => store.requestEvolution(mon(`s${i}`), to))
    for (const rank of [1, 2, 3]) {
      store.accept()
      expect(store.scene).toMatchObject({ rank, total: 3 })
      store.endScene()
    }
  })

  it('only the refused mon loses allowEvolution', () => {
    const store = useEvolutionStore()
    const a = mon('a1')
    const b = mon('b1')
    store.requestEvolution(a, to)
    store.requestEvolution(b, to)
    store.reject()
    expect(a.allowEvolution).toBe(false)
    expect(b.allowEvolution).toBe(true)
  })

  it('accepts a request added while the modal is already open', async () => {
    const store = useEvolutionStore()
    const first = store.requestEvolution(mon('x'), to)
    const late = store.requestEvolution(mon('y'), to)
    store.accept()
    expect(store.pending?.mon.id).toBe('y')
    store.accept()
    expect(await first).toBe(true)
    expect(await late).toBe(true)
  })

  it('does not queue the same mon twice', () => {
    const store = useEvolutionStore()
    const m = mon('z')
    store.requestEvolution(m, to)
    store.requestEvolution(m, to)
    expect(store.total).toBe(1)
  })
})
