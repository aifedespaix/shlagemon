import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import FinishedBanner from '../src/components/shlagemon/FinishedBanner.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { toast } from '../src/modules/toast'
import { useDexFinishedStore } from '../src/stores/dexFinished'
import { useShlagedexStore } from '../src/stores/shlagedex'

describe('finishedBanner', () => {
  it('annonce le nombre de Shlagémons réellement rangés', async () => {
    setActivePinia(createPinia())
    const spy = vi.spyOn(toast, 'success')
    const finished = useDexFinishedStore()
    finished.rules = {
      lineageComplete: false,
      maxLevel: false,
      maxRarity: true,
      needShiny: false,
      needUltra: false,
    }
    const mon = useShlagedexStore().createShlagemon(carapouffe)
    mon.rarity = 100
    const wrapper = mount(FinishedBanner, {
      global: {
        stubs: {
          UiButton: { template: '<button><slot /></button>' },
        },
      },
    })
    await wrapper.findAll('button').find(b => b.text() === 'Ranger')!.trigger('click')

    expect(mon.finished).toBe(true)
    expect(spy.mock.calls[0]?.[0]).toBe('1 Shlagémon rangé dans Terminés')
  })
})
