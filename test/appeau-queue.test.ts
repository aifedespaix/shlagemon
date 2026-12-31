import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAnomalyStore } from '../src/stores/anomaly'
import { useAppeauStore } from '../src/stores/appeau'

vi.mock('../src/modules/toast', () => ({
  toast: Object.assign(vi.fn(), {
    info: vi.fn(),
    success: vi.fn(),
  }),
}))

describe('file d\'appeaux', () => {
  beforeEach(() => setActivePinia(createPinia()))

  function ready(tier = 5) {
    useAnomalyStore().active = true
    const store = useAppeauStore()
    store.tier = tier
    return store
  }

  it('ajoute à la suite, puis retire en retouchant', () => {
    const store = ready()
    store.toggle(2)
    store.toggle(0)
    store.toggle(1)
    expect(store.lineup).toEqual([2, 0, 1])
    store.toggle(0)
    expect(store.lineup).toEqual([2, 1])
    store.toggle(2)
    expect(store.lineup).toEqual([1])
  })

  it('passe au suivant quand l\'appeau est vide, puis s\'arrête', () => {
    const store = ready()
    store.charges[0] = 1
    store.charges[1] = 1
    store.toggle(0)
    store.toggle(1)
    store.wildDefeated()
    expect(store.active).toBe(1)
    expect(store.queue).toEqual([])
    store.wildDefeated()
    expect(store.active).toBeNull()
  })

  it('enchaîne tous les sifflets jouables du plus bas au plus haut', () => {
    const store = ready()
    store.charges[2] = 0
    store.chainAll()
    expect(store.lineup).toEqual([0, 1, 3, 4])
    store.use(null)
    expect(store.lineup).toEqual([])
  })

  it('n\'ajoute ni un sifflet vide ni un sifflet pas encore gagné', () => {
    const store = ready(2)
    store.charges[1] = 0
    store.toggle(1)
    store.toggle(4)
    expect(store.lineup).toEqual([])
  })
})
