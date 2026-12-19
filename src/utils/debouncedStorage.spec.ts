import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDebouncedStorage, lazySerializer } from './debouncedStorage'

function memoryStorage() {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  }
}

describe('createDebouncedStorage', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('groups rapid writes into a single write of the latest value', () => {
    const base = memoryStorage()
    const spy = vi.spyOn(base, 'setItem')
    const storage = createDebouncedStorage(base, 500)
    storage.setItem('a', '1')
    storage.setItem('a', '2')
    storage.setItem('a', '3')
    expect(spy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(500)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(base.data.get('a')).toBe('3')
  })

  it('reads pending values before they are flushed', () => {
    const storage = createDebouncedStorage(memoryStorage(), 500)
    storage.setItem('a', 'x')
    expect(storage.getItem('a')).toBe('x')
  })

  it('flushes immediately on demand and cancels the timer', () => {
    const base = memoryStorage()
    const storage = createDebouncedStorage(base, 500)
    storage.setItem('a', 'x')
    storage.setItem('b', 'y')
    storage.flush()
    expect(base.data.get('a')).toBe('x')
    expect(base.data.get('b')).toBe('y')
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('lazySerializer', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('serializes once, at write time, with the latest state', () => {
    const base = memoryStorage()
    const storage = createDebouncedStorage(base, 500)
    const serialize = vi.fn((d: { n: number }) => JSON.stringify(d))
    const serializer = lazySerializer({ serialize, deserialize: JSON.parse })
    const state = { n: 1 }
    storage.setItem('k', serializer.serialize(state))
    state.n = 2
    storage.setItem('k', serializer.serialize(state))
    state.n = 3
    expect(serialize).not.toHaveBeenCalled()
    expect(storage.getItem('k')).toBe('{"n":3}')
    vi.advanceTimersByTime(500)
    expect(base.data.get('k')).toBe('{"n":3}')
  })
})
