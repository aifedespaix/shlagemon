import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import BattleMain from '../src/components/battle/Main.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { salamiches } from '../src/data/shlagemons/salamiches'
import { useShlagedexStore } from '../src/stores/shlagedex'

describe('battleMain switch', () => {
  it('updates hp when active shlagemon changes', async () => {
    vi.useFakeTimers()
    const pinia = createPinia()
    setActivePinia(pinia)
    const dex = useShlagedexStore()
    const mon1 = dex.createShlagemon(carapouffe)
    const mon2 = dex.createShlagemon(salamiches)
    dex.setActiveShlagemon(mon1)
    const wrapper = mount(BattleMain, {
      global: {
        plugins: [pinia],
        stubs: ['ProgressBar', 'ImageByBackground', 'ShlagemonType'],
      },
    })
    await nextTick()
    let hpDisplay = wrapper.get('.card-player .hp').text()
    expect(hpDisplay).toContain(String(mon1.hp))
    dex.setActiveShlagemon(mon2)
    await nextTick()
    hpDisplay = wrapper.get('.card-player .hp').text()
    expect(hpDisplay).toContain(String(mon2.hp))
    wrapper.unmount()
    vi.useRealTimers()
  })
})
