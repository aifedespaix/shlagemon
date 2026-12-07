import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import LayoutTitledPanel from '../src/components/layout/TitledPanel.vue'

describe('layoutTitledPanel', () => {
  it('renders the exit button in the header by default', () => {
    const wrapper = mount(LayoutTitledPanel, {
      props: { title: 'Title', exitText: 'Exit' },
    })
    expect(wrapper.find('header button').exists()).toBe(true)
  })

  it('emits exit when the header button is clicked', async () => {
    const wrapper = mount(LayoutTitledPanel, {
      props: { title: 'Title', exitText: 'Exit' },
    })
    await wrapper.find('header button').trigger('click')
    expect(wrapper.emitted('exit')).toHaveLength(1)
  })

  it('hides the exit button when showExit is false', () => {
    const wrapper = mount(LayoutTitledPanel, {
      props: { title: 'Title', exitText: 'Exit', showExit: false },
    })
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('renders the footer slot only when showFooter is true', () => {
    const slots = { footer: '<span class="foot">F</span>' }
    const shown = mount(LayoutTitledPanel, {
      props: { title: 'T', exitText: 'E' },
      slots,
    })
    const hidden = mount(LayoutTitledPanel, {
      props: { title: 'T', exitText: 'E', showFooter: false },
      slots,
    })
    expect(shown.find('.foot').exists()).toBe(true)
    expect(hidden.find('.foot').exists()).toBe(false)
  })
})
