import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import MasterMind from '../src/components/minigame/MasterMind.vue'

describe('shlagmind component', () => {
  it('renders without crashing', () => {
    const wrapper = mount(MasterMind, { props: {} })
    expect(wrapper.exists()).toBe(true)
  })
})

describe('shlagmind jeu', () => {
  it('gagne quand la proposition est la solution, copie une ancienne ligne', async () => {
    const wrapper = mount(MasterMind)
    const vm = wrapper.vm as any
    const sol: string[] = vm.solution
    sol.forEach((id, i) => vm.put(i, { id }))
    vm.validate()
    expect(vm.status).toBe('won')
  })
  it('perd après 5 mauvaises tentatives', async () => {
    const wrapper = mount(MasterMind)
    const vm = wrapper.vm as any
    const sol: string[] = vm.solution
    const wrong = [...sol].reverse()
    for (let n = 0; n < 5; n++) {
      wrong.forEach((id, i) => vm.put(i, { id }))
      vm.validate()
    }
    expect(vm.status).toBe('lost')
  })
})
