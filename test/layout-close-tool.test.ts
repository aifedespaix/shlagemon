import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useLayoutStore } from '../src/stores/layout'
import { useMobileTabStore } from '../src/stores/mobileTab'
import { useUIStore } from '../src/stores/ui'

describe('layout.closeTool', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('returns to the game alone and keeps the tool for the gamepad', () => {
    useUIStore().isMobile = true
    const mobile = useMobileTabStore()
    const layout = useLayoutStore()
    mobile.set('inventory')
    layout.toggleExpanded('inventory')
    layout.closeTool()
    expect(mobile.current).toBe('game')
    expect(mobile.last).toBe('inventory')
    expect(layout.expanded).toBeNull()
  })
})
