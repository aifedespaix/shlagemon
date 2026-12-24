import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TAP_GUARD_MS, useTapGuard } from '../src/composables/useTapGuard'

function fire(guard: ReturnType<typeof useTapGuard>) {
  const down = new Event('pointerdown', { cancelable: true })
  const click = new Event('click', { cancelable: true })
  guard.pointerdown(down)
  guard.click(click)
  return !click.defaultPrevented
}

describe('useTapGuard', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('laisse tout passer tant qu’il n’est pas armé', () => {
    expect(fire(useTapGuard())).toBe(true)
  })

  it('avale les clics juste après l’ouverture puis les accepte', () => {
    const guard = useTapGuard()
    guard.arm()
    expect(fire(guard)).toBe(false)
    vi.advanceTimersByTime(TAP_GUARD_MS)
    expect(fire(guard)).toBe(true)
  })

  it('reste protégé tant que le joueur martèle', () => {
    const guard = useTapGuard()
    guard.arm()
    for (let i = 0; i < 20; i++) {
      vi.advanceTimersByTime(150)
      expect(fire(guard)).toBe(false)
    }
    vi.advanceTimersByTime(400)
    expect(fire(guard)).toBe(true)
  })
})
