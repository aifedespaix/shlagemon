import { describe, expect, it } from 'vitest'
import {
  defaultSidebarState,
  FOLDED_HEIGHT,
  hasFullHeight,
  isSplit,
  normalizeSidebarState,
  sidebarBoxes,
  snapRatio,
  toggleFold,
  toggleFullHeight,
} from './sidebarLayout'

const open = defaultSidebarState(1920, 1080)

describe('sidebar layout', () => {
  it('starts with both panels on a large screen', () => {
    expect(open).toEqual({
      rail: false,
      folded: { inventory: false, achievements: false },
      ratio: 0.6,
    })
  })

  it('folds the second panel and starts with the rail on a small narrow screen', () => {
    const state = defaultSidebarState(1280, 720)
    expect(state.rail).toBe(true)
    expect(state.folded).toEqual({ inventory: false, achievements: true })
  })

  it('never keeps both panels folded', () => {
    const folded = toggleFold({
      ...open,
      folded: { inventory: false, achievements: true },
    }, 'inventory')
    expect(folded.folded).toEqual({ inventory: true, achievements: false })
    expect(normalizeSidebarState({
      folded: { inventory: true, achievements: true },
    }, open).folded.achievements).toBe(false)
  })

  it('gives a panel the whole height then restores the split', () => {
    const full = toggleFullHeight(open, 'inventory')
    expect(hasFullHeight(full, 'inventory')).toBe(true)
    expect(full.folded.achievements).toBe(true)
    expect(toggleFullHeight(full, 'inventory').folded).toEqual({ inventory: false, achievements: false })
    expect(hasFullHeight(toggleFullHeight(open, 'achievements'), 'achievements')).toBe(true)
  })

  it('shares the height according to the ratio', () => {
    const boxes = sidebarBoxes(['inventory', 'achievements'], open)
    expect(boxes.inventory?.height).toBe('calc(60% - calc(0.25rem / 2))')
    expect(boxes.achievements?.alignSelf).toBe('end')
    expect(isSplit(['inventory', 'achievements'], open)).toBe(true)
  })

  it('shrinks a folded panel to its title bar', () => {
    const state = toggleFold(open, 'achievements')
    const boxes = sidebarBoxes(['inventory', 'achievements'], state)
    expect(boxes.achievements?.height).toBe(FOLDED_HEIGHT)
    expect(boxes.inventory?.height).toBe(`calc(100% - ${FOLDED_HEIGHT} - 0.25rem)`)
    expect(isSplit(['inventory', 'achievements'], state)).toBe(false)
  })

  it('gives the whole height to a lone panel', () => {
    expect(sidebarBoxes(['achievements'], open)).toEqual({
      achievements: { height: '100%', alignSelf: 'start' },
    })
  })

  it('snaps the splitter to an edge by folding', () => {
    expect(snapRatio(0.1)).toEqual({ ratio: 0.6, fold: 'inventory' })
    expect(snapRatio(0.9)).toEqual({ ratio: 0.6, fold: 'achievements' })
    expect(snapRatio(0.45)).toEqual({ ratio: 0.45, fold: null })
  })
})
