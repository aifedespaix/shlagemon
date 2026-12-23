import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import CardTrigger from './CardTrigger.vue'

const mon = {
  lvl: 1,
  hp: 1,
  rarity: 1,
  base: {
    id: 'bulgrosboule',
    name: 'data.shlagemons.bulgrosboule.name',
    description: 'data.shlagemons.bulgrosboule.description',
    types: [],
  },
} as never

describe('shlagemon card trigger', () => {
  it('opens the card when the sprite is touched', async () => {
    const wrapper = mount(CardTrigger, {
      props: { mon },
      slots: { default: '<img alt="">' },
      global: {
        stubs: {
          CardModal: { template: '<div data-test="card" />' },
        },
        mocks: {
          $t: (key: string) => key,
        },
      },
    })
    expect(wrapper.find('[data-test="card"]').exists()).toBe(false)
    await wrapper.get('[data-test="open-card"]').trigger('click')
    await nextTick()
    expect(wrapper.find('[data-test="card"]').exists()).toBe(true)
  })
})
