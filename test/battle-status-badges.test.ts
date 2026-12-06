import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import StatusBadges from '../src/components/battle/mon/StatusBadges.vue'

describe('battle StatusBadges timer', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('does not run a timer when there is nothing to display', () => {
    const wrapper = mount(StatusBadges, {
      global: {
        stubs: { BattleEffectBadge: true, BattleDiseaseBadge: true },
      },
    })
    expect(vi.getTimerCount()).toBe(0)
    wrapper.unmount()
  })

  it('starts ticking once a badge appears and stops when it disappears', async () => {
    const wrapper = mount(StatusBadges, {
      props: { disease: false },
      global: {
        stubs: { BattleEffectBadge: true, BattleDiseaseBadge: true },
      },
    })
    await wrapper.setProps({ disease: true })
    expect(vi.getTimerCount()).toBe(1)
    await wrapper.setProps({ disease: false })
    expect(vi.getTimerCount()).toBe(0)
    wrapper.unmount()
  })
})
