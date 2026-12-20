import type { BackContext } from './backNavigation'
import { describe, expect, it } from 'vitest'
import { buildGuardState, isGuardState, resolveBack } from './backNavigation'

function ctx(overrides: Partial<BackContext> = {}): BackContext {
  return {
    modalOpen: false,
    storyDialog: false,
    flyout: false,
    mapOpen: false,
    mapCard: false,
    sheetOpen: false,
    expandedTool: false,
    layer: false,
    activity: null,
    arenaFighting: false,
    scene: 'battle',
    inVillage: false,
    traveling: false,
    ...overrides,
  }
}

describe('resolveBack', () => {
  it('closes the card over the map before the map', () => {
    expect(resolveBack(ctx({ mapOpen: true, mapCard: true }))).toBe('layer')
    expect(resolveBack(ctx({ mapOpen: true }))).toBe('close-map')
  })

  it('asks for confirmation only in a wild zone with nothing open', () => {
    expect(resolveBack(ctx())).toBe('confirm-quit')
  })

  it('closes a modal before anything else', () => {
    expect(resolveBack(ctx({ modalOpen: true, mapOpen: true, activity: 'shop' }))).toBe('close-modal')
  })

  it('ignores back during a story dialog or a trip', () => {
    expect(resolveBack(ctx({ storyDialog: true, mapOpen: true }))).toBe('ignore')
    expect(resolveBack(ctx({ traveling: true }))).toBe('ignore')
  })

  it('peels tools from the flyout to the expanded panel', () => {
    expect(resolveBack(ctx({ flyout: true, mapOpen: true }))).toBe('close-flyout')
    expect(resolveBack(ctx({ mapOpen: true, sheetOpen: true }))).toBe('close-map')
    expect(resolveBack(ctx({ sheetOpen: true, expandedTool: true }))).toBe('close-sheet')
    expect(resolveBack(ctx({ expandedTool: true }))).toBe('collapse-tool')
  })

  it('leaves an activity, then the village, then asks to quit', () => {
    expect(resolveBack(ctx({ activity: 'shop', scene: 'village', inVillage: true }))).toBe('leave-activity')
    expect(resolveBack(ctx({ scene: 'village', inVillage: true }))).toBe('leave-village')
    expect(resolveBack(ctx({ scene: 'battle' }))).toBe('confirm-quit')
  })

  it('lets a screen answer by itself before the default exit', () => {
    expect(resolveBack(ctx({ layer: true, activity: 'arena', arenaFighting: true }))).toBe('layer')
    expect(resolveBack(ctx({ layer: true, mapOpen: true }))).toBe('close-map')
    expect(resolveBack(ctx({ layer: true, modalOpen: true }))).toBe('close-modal')
  })

  it('never leaves a running fight by accident', () => {
    expect(resolveBack(ctx({ activity: 'arena', arenaFighting: true }))).toBe('blocked-fight')
    expect(resolveBack(ctx({ scene: 'trainerBattle' }))).toBe('blocked-fight')
  })
})

describe('guard state', () => {
  it('marks a copy of the router state and moves its position', () => {
    const state = { back: null, current: '/fr/play', position: 3 }
    const guard = buildGuardState(state)
    expect(isGuardState(guard)).toBe(true)
    expect(guard.position).toBe(4)
    expect(guard.current).toBe('/fr/play')
    expect(isGuardState(state)).toBe(false)
  })

  it('copes with an empty state', () => {
    expect(isGuardState(buildGuardState(null))).toBe(true)
    expect(isGuardState(null)).toBe(false)
    expect(isGuardState('x')).toBe(false)
  })
})
