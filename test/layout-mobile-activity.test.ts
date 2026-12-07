import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { createApp, nextTick } from 'vue'
import { useLayoutStore } from '../src/stores/layout'
import { useMainPanelStore } from '../src/stores/mainPanel'
import { useMobileTabStore } from '../src/stores/mobileTab'

function mockMobile(matches: boolean) {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches,
    media: '',
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

function setup() {
  const pinia = createPinia()
  createApp({}).use(pinia)
  setActivePinia(pinia)
  const layout = useLayoutStore()
  return {
    layout,
    panel: useMainPanelStore(),
    mobile: useMobileTabStore(),
  }
}

describe('layout store — activities on mobile', () => {
  it.each([
    'showShop',
    'showArena',
    'showMiniGame',
    'showDojo',
    'showBreeding',
    'showPoulailler',
  ] as const)(
    '%s frees the whole height and restores the bottom tool on exit',
    async (open) => {
      const originalMatchMedia = window.matchMedia
      mockMobile(true)
      const { layout, panel, mobile } = setup()

      mobile.set('zones')
      panel[open]()
      await nextTick()
      expect(mobile.current).toBe('game')
      expect(panel.activity).toBe(panel.current)
      expect(layout.scene).toBe(panel.scene)

      panel.showVillage()
      await nextTick()
      expect(mobile.current).toBe('zones')
      expect(panel.activity).toBeNull()

      window.matchMedia = originalMatchMedia
    },
  )

  it('keeps a tool opened during the activity', async () => {
    const originalMatchMedia = window.matchMedia
    mockMobile(true)
    const { panel, mobile } = setup()

    mobile.set('zones')
    panel.showShop()
    await nextTick()
    mobile.set('inventory')
    panel.showVillage()
    await nextTick()
    expect(mobile.current).toBe('inventory')

    window.matchMedia = originalMatchMedia
  })

  it('expands a tool and collapses it back', async () => {
    const originalMatchMedia = window.matchMedia
    mockMobile(true)
    const { layout, mobile } = setup()

    mobile.set('zones')
    layout.toggleExpanded('map')
    expect(layout.expanded).toBe('map')
    layout.collapse()
    expect(layout.expanded).toBeNull()

    layout.toggleExpanded('map')
    mobile.set('inventory')
    await nextTick()
    // switching tool keeps the expanded state
    expect(layout.expanded).toBe('inventory')

    mobile.set('game')
    await nextTick()
    expect(layout.expanded).toBeNull()

    window.matchMedia = originalMatchMedia
  })

  it('opens achievements beside the game and lets the gamepad toggle full screen', () => {
    const originalMatchMedia = window.matchMedia
    mockMobile(true)
    const { layout, mobile } = setup()

    mobile.set('achievements')
    expect(layout.expanded).toBeNull()
    layout.toggleGameVisibility()
    expect(layout.expanded).toBe('achievements')
    layout.toggleGameVisibility()
    expect(layout.expanded).toBeNull()
    expect(mobile.current).toBe('achievements')

    window.matchMedia = originalMatchMedia
  })
})
