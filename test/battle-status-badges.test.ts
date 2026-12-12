import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import DiseaseBadge from '../src/components/battle/DiseaseBadge.vue'
import StatusBadges from '../src/components/battle/mon/StatusBadges.vue'

describe('battle StatusBadges', () => {
  it('shows the disease badge only when sick', async () => {
    const wrapper = mount(StatusBadges, {
      global: {
        stubs: { DiseaseBadge: true },
      },
    })
    expect(wrapper.findComponent(DiseaseBadge).exists()).toBe(false)
    await wrapper.setProps({ disease: true })
    expect(wrapper.findComponent(DiseaseBadge).exists()).toBe(true)
  })
})
