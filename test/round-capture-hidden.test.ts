import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import BattleCapture from '../src/components/battle/Capture.vue'
import Round from '../src/components/battle/Round.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { salamiches } from '../src/data/shlagemons/salamiches'
import { useShlagedexStore } from '../src/stores/shlagedex'

describe('ennemi capturé', () => {
  it('reste masqué après la capture, jusqu\'à l\'ennemi suivant', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const dex = useShlagedexStore()
    const player = dex.createShlagemon(carapouffe)
    dex.setActiveShlagemon(player)
    const wrapper = mount(Round, {
      props: {
        player,
        enemy: dex.createShlagemon(salamiches),
      },
      global: {
        plugins: [pinia],
        stubs: {
          BattleShlagemon: { template: '<div />' },
          BattleToast: true,
        },
        directives: {
          tooltip: () => {},
        },
      },
    })
    const capture = wrapper.findComponent(BattleCapture)
    capture.vm.$emit('update:capturing', true)
    await nextTick()
    expect(wrapper.get('.enemy-wrap').classes()).toContain('is-capturing')

    // Fin de séquence, telle que Capture.vue l'émet : la ball se ferme puis rend la main.
    capture.vm.$emit('update:capturing', false)
    capture.vm.$emit('finished', true)
    await nextTick()
    expect(wrapper.get('.enemy-wrap').classes()).toContain('is-capturing')

    await wrapper.setProps({
      enemy: dex.createShlagemon(carapouffe),
    })
    await nextTick()
    expect(wrapper.findAll('.enemy-wrap').at(-1)!.classes()).not.toContain('is-capturing')
    wrapper.unmount()
  })
})
