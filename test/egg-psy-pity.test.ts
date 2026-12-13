import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PSY_PITY_THRESHOLD, useEggStore } from '~/stores/egg'

vi.mock('~/modules/i18n', () => ({
  i18n: {
    global: {
      t: (k: string) => k,
    },
  },
}))
vi.mock('~/modules/toast', () => ({
  toast: {
    success: vi.fn(),
  },
}))

describe('pitié des œufs psy', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('garantit Wem au plus tard au 8e œuf psy sans Wem', () => {
    const store = useEggStore()
    let tries = 0
    let gotWem = false
    while (!gotWem && tries < PSY_PITY_THRESHOLD) {
      store.incubator.splice(0)
      store.startIncubation('psy')
      gotWem = store.incubator[0].base.id === 'wem'
      tries++
    }
    expect(gotWem).toBe(true)
    expect(tries).toBeLessThanOrEqual(PSY_PITY_THRESHOLD)
  })

  it('ne touche pas aux autres types ni aux œufs d\'élevage', () => {
    const store = useEggStore()
    for (let i = 0; i < 30; i++) {
      store.incubator.splice(0)
      store.startIncubation('feu')
      expect(store.incubator[0].base.id).not.toBe('wem')
    }
    expect(store.psyEggsWithoutWem).toBe(0)
  })
})
