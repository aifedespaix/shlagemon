import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { createApp, nextTick } from 'vue'
import { useLayoutStore } from '../src/stores/layout'
import { useMobileTabStore } from '../src/stores/mobileTab'

function setup() {
  const original = window.matchMedia
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: true,
    media: '',
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia
  const pinia = createPinia()
  createApp({}).use(pinia)
  setActivePinia(pinia)
  return {
    layout: useLayoutStore(),
    mobile: useMobileTabStore(),
    restore: () => { window.matchMedia = original },
  }
}

describe('layout: expanded state across tools', () => {
  it('keeps the expanded panel when switching tool, and collapses on demand', async () => {
    const { layout, mobile, restore } = setup()
    mobile.set('inventory')
    layout.toggleExpanded('inventory')
    mobile.set('zones')
    await nextTick()
    expect(layout.expanded).toBe('map')
    layout.collapse()
    expect(layout.expanded).toBeNull()
    restore()
  })

  it('stays split when switching from split', async () => {
    const { layout, mobile, restore } = setup()
    mobile.set('inventory')
    await nextTick()
    mobile.set('zones')
    await nextTick()
    expect(layout.expanded).toBeNull()
    restore()
  })

  it('resets when going back to the game', async () => {
    const { layout, mobile, restore } = setup()
    mobile.set('inventory')
    await nextTick()
    layout.toggleExpanded('inventory')
    mobile.set('game')
    await nextTick()
    mobile.set('zones')
    await nextTick()
    expect(layout.expanded).toBeNull()
    restore()
  })
})
