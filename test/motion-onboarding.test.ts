import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAccessibilityStore } from '../src/stores/accessibility'
import { useMotionOnboardingStore } from '../src/stores/motionOnboarding'

vi.mock('../src/composables/useMotionGestures', () => ({
  isMotionSupported: () => true,
}))

describe('parcours des gestes au mouvement', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: true }),
    })
  })

  it('invite après 20 victoires ou 10 captures', () => {
    const s = useMotionOnboardingStore()
    for (let i = 0; i < 19; i++) s.registerKill(false)
    expect(s.pending).toBeNull()
    s.registerKill(false)
    expect(s.pending).toBe('invite')
  })

  it('« pas maintenant » remet les compteurs à zéro', () => {
    const s = useMotionOnboardingStore()
    for (let i = 0; i < 10; i++) s.registerCapture(false)
    expect(s.pending).toBe('invite')
    s.postponeInvite()
    expect(s.pending).toBeNull()
    expect(s.captures).toBe(0)
  })

  it('ne repropose jamais après un refus définitif', () => {
    const s = useMotionOnboardingStore()
    s.declineInvite()
    for (let i = 0; i < 30; i++) s.registerKill(false)
    expect(s.pending).toBeNull()
  })

  it('demande « tu gardes ? » après 3 victoires obtenues avec les gestes, pas sans', () => {
    const s = useMotionOnboardingStore()
    useAccessibilityStore().motionMode = 'all'
    for (let i = 0; i < 5; i++) s.registerKill(false)
    expect(s.pending).toBeNull()
    s.registerKill(true)
    s.registerCapture(true)
    expect(s.pending).toBeNull()
    s.registerKill(true)
    expect(s.pending).toBe('review')
  })
})
