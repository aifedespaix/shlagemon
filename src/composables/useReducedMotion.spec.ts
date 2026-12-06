import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAccessibilityStore } from '~/stores/accessibility'
import { useReducedMotion } from './useReducedMotion'

describe('useReducedMotion', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('follows the manual override over the system preference', () => {
    const store = useAccessibilityStore()
    const reduced = useReducedMotion()
    store.setReduceMotionOverride(true)
    expect(reduced.value).toBe(true)
    store.setReduceMotionOverride(false)
    expect(reduced.value).toBe(false)
  })
})
