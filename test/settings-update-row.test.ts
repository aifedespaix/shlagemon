import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePwaUpdateStore } from '../src/stores/pwaUpdate'

describe('pwaUpdate checkForUpdate', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('reports error without registration', async () => {
    const s = usePwaUpdateStore()
    await s.checkForUpdate()
    expect(s.checkStatus).toBe('error')
  })

  it('reports upToDate when nothing is waiting', async () => {
    const s = usePwaUpdateStore()
    s.registerRegistration({
      update: vi.fn().mockResolvedValue(undefined),
      installing: null,
      waiting: null,
    } as never)
    await s.checkForUpdate()
    expect(s.checkStatus).toBe('upToDate')
  })

  it('reports available when a worker is waiting', async () => {
    const s = usePwaUpdateStore()
    s.registerRegistration({
      update: vi.fn().mockResolvedValue(undefined),
      installing: null,
      waiting: {},
    } as never)
    await s.checkForUpdate()
    expect(s.checkStatus).toBe('available')
    expect(s.needRefresh).toBe(true)
  })

  it('reports error when update rejects', async () => {
    const s = usePwaUpdateStore()
    s.registerRegistration({
      update: vi.fn().mockRejectedValue(new Error('x')),
    } as never)
    await s.checkForUpdate()
    expect(s.checkStatus).toBe('error')
  })
})
