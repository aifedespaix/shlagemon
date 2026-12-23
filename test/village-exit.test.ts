import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useVillageExitStore } from '../src/stores/villageExit'

const guard = {
  title: 't',
  text: 'x',
  confirmLabel: 'ok',
  stayLabel: 'no',
}

describe('village exit', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('leaves at once when nothing is in progress', () => {
    const leave = vi.fn()
    useVillageExitStore().request(leave)
    expect(leave).toHaveBeenCalledOnce()
  })

  it('asks first while a game is in progress, then leaves on confirm', () => {
    const store = useVillageExitStore()
    const leave = vi.fn()
    const beforeLeave = vi.fn()
    store.register(() => ({ ...guard, beforeLeave }))
    store.request(leave)
    expect(leave).not.toHaveBeenCalled()
    store.confirm()
    expect(beforeLeave).toHaveBeenCalledOnce()
    expect(leave).toHaveBeenCalledOnce()
  })

  it('stays on cancel, and forgets a guard once removed', () => {
    const store = useVillageExitStore()
    const leave = vi.fn()
    const unregister = store.register(() => guard)
    store.request(leave)
    store.cancel()
    expect(leave).not.toHaveBeenCalled()
    unregister()
    store.request(leave)
    expect(leave).toHaveBeenCalledOnce()
  })
})
