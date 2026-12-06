import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProgressBar from './ProgressBar.vue'

describe('ui ProgressBar', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('stops requesting animation frames once the bar has settled', async () => {
    vi.useFakeTimers()
    const raf = vi.fn((cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 16) as unknown as number)
    vi.stubGlobal('requestAnimationFrame', raf)
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))

    const wrapper = mount(ProgressBar, {
      props: { value: 50, max: 100 },
    })
    await vi.advanceTimersByTimeAsync(200)
    const callsAtRest = raf.mock.calls.length
    await vi.advanceTimersByTimeAsync(2000)
    expect(raf.mock.calls.length).toBe(callsAtRest)

    // A new target wakes the loop up again.
    await wrapper.setProps({ value: 80 })
    await vi.advanceTimersByTimeAsync(100)
    expect(raf.mock.calls.length).toBeGreaterThan(callsAtRest)

    wrapper.unmount()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('reaches zero promptly when value drops to zero', async () => {
    vi.useFakeTimers()
    const originalRaf = globalThis.requestAnimationFrame
    const originalCaf = globalThis.cancelAnimationFrame
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 16))
    vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))

    const wrapper = mount(ProgressBar, {
      props: { value: 100, max: 100 },
    })

    // Allow initial rAF
    await vi.advanceTimersByTimeAsync(16)

    await wrapper.setProps({ value: 0 })

    // Advance enough time for the bar to drain
    await vi.advanceTimersByTimeAsync(500)

    const bar = wrapper.get('[role="progressbar"] > div')
    expect(bar.attributes('style')).toContain('scaleX(0)')

    wrapper.unmount()
    vi.useRealTimers()
    globalThis.requestAnimationFrame = originalRaf
    globalThis.cancelAnimationFrame = originalCaf
    vi.unstubAllGlobals()
  })
})
