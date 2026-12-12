/* eslint-disable import/first */
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const playTypingSfx = vi.fn()
vi.mock('~/stores/audio', () => ({
  useAudioStore: () => ({ playTypingSfx }),
}))

import TypingText from './TypingText.vue'

describe('ui TypingText', () => {
  beforeEach(() => {
    playTypingSfx.mockReset()
  })

  it('reveals characters from real elapsed time and throttles the SFX', async () => {
    vi.useFakeTimers()
    const wrapper = mount(TypingText, {
      props: { text: 'abcdefghij', speed: 10 },
    })
    expect(wrapper.text()).toBe('a')
    expect(playTypingSfx).toHaveBeenCalledTimes(1)

    // One long frame: the text catches up with the clock, one sound only.
    vi.setSystemTime(Date.now() + 40)
    await vi.advanceTimersByTimeAsync(40)
    expect(wrapper.text().length).toBeGreaterThanOrEqual(4)
    expect(playTypingSfx.mock.calls.length).toBeLessThanOrEqual(2)

    await vi.advanceTimersByTimeAsync(500)
    expect(wrapper.text()).toBe('abcdefghij')
    expect(wrapper.emitted('finished')).toHaveLength(1)

    vi.useRealTimers()
  })

  it('cancels pending timer when text changes', async () => {
    vi.useFakeTimers()
    const wrapper = mount(TypingText, {
      props: { text: 'ab', speed: 10 },
    })

    expect(playTypingSfx).toHaveBeenCalledTimes(1)

    await wrapper.setProps({ text: 'x' })
    expect(wrapper.text()).toBe('x')

    await vi.runAllTimersAsync()
    expect(wrapper.text()).toBe('x')

    vi.useRealTimers()
  })
})
