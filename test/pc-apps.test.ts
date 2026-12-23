import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { questSeries } from '../src/data/questSeries'
import { usePcAppsStore } from '../src/stores/pcApps'

describe('pc apps', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('keeps the basic apps open from the start', () => {
    const store = usePcAppsStore()
    expect(store.isOpen('mail')).toBe(true)
    expect(store.isOpen('wiki')).toBe(true)
    expect(store.isOpen('messenger')).toBe(false)
  })

  it('announces only what arrives after the first reading', () => {
    const store = usePcAppsStore()
    expect(store.record(['messenger'])).toEqual([])
    expect(store.unseen.messenger).toBeUndefined()
    expect(store.record(['messenger', 'paint'])).toEqual(['paint'])
    expect(store.unseen.paint).toBe(true)
    store.markSeen('paint')
    expect(store.unseen.paint).toBeUndefined()
    // Une application acquise le reste.
    store.record([])
    expect(store.isOpen('paint')).toBe(true)
  })

  it('tells quest targets which app they need', () => {
    const paint = questSeries.find(s => s.id === 'bureau')!.steps.find(s => s.stat === 'draw')!
    expect(paint.target).toMatchObject({ kind: 'poi', poi: 'bar', app: 'paint' })
  })
})
