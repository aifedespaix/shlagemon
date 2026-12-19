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

  it('goes through downloading with real progress then available', async () => {
    const s = usePwaUpdateStore()
    const worker = { state: 'installing', scriptURL: 'https://x.test/sw.js' }
    const manifest = 'precacheAndRoute([{url:"a.js",revision:null},{url:"b.js",revision:null}])'
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      text: async () => manifest,
    }))
    const cache = new Set<string>()
    vi.stubGlobal('caches', {
      keys: async () => ['workbox-precache-v2-x'],
      open: async () => ({
        keys: async () => [...cache].map(url => ({ url })),
      }),
    })
    const reg = {
      update: vi.fn().mockResolvedValue(undefined),
      installing: worker,
      waiting: null,
    }
    s.registerRegistration(reg as never)
    const p = s.checkForUpdate()
    await vi.waitFor(() => expect(s.checkStatus).toBe('downloading'))
    await vi.waitFor(() => expect(s.progress).toEqual({ done: 0, total: 2 }))
    cache.add('https://x.test/a.js')
    await vi.waitFor(() => expect(s.progress).toEqual({ done: 1, total: 2 }))
    reg.waiting = {} as never
    worker.state = 'installed'
    await p
    expect(s.checkStatus).toBe('available')
    expect(s.progress).toBeNull()
    vi.unstubAllGlobals()
  })
})
