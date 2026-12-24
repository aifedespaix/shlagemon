import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick } from 'vue'
import { useDialogStore } from '../src/stores/dialog'
import { useGameStateStore } from '../src/stores/gameState'
import { useLayoutStore } from '../src/stores/layout'
import { useMobileTabStore } from '../src/stores/mobileTab'

const originalMatchMedia = window.matchMedia

afterEach(() => {
  window.matchMedia = originalMatchMedia
})

function setup() {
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
  useGameStateStore().setHasPokemon(true)
  const dialog = useDialogStore()
  dialog.markDone('starter')
  return {
    dialog,
    layout: useLayoutStore(),
    mobile: useMobileTabStore(),
  }
}

describe('layout store — story dialogs on mobile', () => {
  it('closes the inventory sheet for its intro dialog, then reopens it', async () => {
    const { dialog, layout, mobile } = setup()

    mobile.set('inventory')
    await nextTick()
    // The sheet would hide the dialog: it is closed, and the dialog stays.
    expect(mobile.current).toBe('game')
    expect(dialog.isDialogVisible).toBe(true)
    expect(layout.activity).toBe('dialog')
    expect(layout.sheetOpen).toBe(false)

    dialog.markDone('inventoryIntro')
    await nextTick()
    expect(mobile.current).toBe('inventory')
    expect(layout.sheetOpen).toBe(true)
  })
})
