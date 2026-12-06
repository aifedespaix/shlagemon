import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import { usePlaytimeStore } from '../src/stores/playtime'

/**
 * Ensures playtime increases every second and minutes are derived correctly.
 */
describe('playtime store', () => {
  it('increments seconds and computes minutes', () => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    const store = usePlaytimeStore()
    expect(store.seconds).toBe(0)
    expect(store.minutes).toBe(0)
    vi.advanceTimersByTime(1_000)
    expect(store.seconds).toBe(1)
    expect(store.minutes).toBe(0)
    vi.advanceTimersByTime(59_000)
    expect(store.seconds).toBe(60)
    expect(store.minutes).toBe(1)
    vi.advanceTimersByTime(120_000)
    expect(store.seconds).toBe(180)
    expect(store.minutes).toBe(3)
    vi.useRealTimers()
  })

  it('migrates legacy playtime stored in minutes', () => {
    window.localStorage.setItem('playtime', JSON.stringify({ minutes: 5 }))
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    // Plugins are only applied once the pinia instance is installed on an app.
    createApp({}).use(pinia)
    setActivePinia(pinia)
    const store = usePlaytimeStore()
    expect(store.seconds).toBe(300)
    window.localStorage.clear()
  })
})
