import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ArrowButton from './ArrowButton.vue'

const global = {
  mocks: {
    t: (k: string) => k,
  },
  stubs: { Transition: false },
}

describe('map ArrowButton', () => {
  it('rend une bande accessible et émet click', async () => {
    const wrapper = mount(ArrowButton, {
      props: { direction: 'prev' },
      global,
    })
    const btn = wrapper.get('button')
    expect(btn.attributes('type')).toBe('button')
    expect(btn.attributes('aria-label')).toBeTruthy()
    expect(btn.classes()).toContain('left-0')
    await btn.trigger('click')
    expect(wrapper.emitted('click')).toHaveLength(1)
  })

  it('se place à droite pour next', () => {
    const wrapper = mount(ArrowButton, {
      props: { direction: 'next' },
      global,
    })
    expect(wrapper.get('button').classes()).toContain('right-0')
  })

  it('disparaît quand désactivé', () => {
    const wrapper = mount(ArrowButton, {
      props: { direction: 'next', disabled: true },
      global,
    })
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
