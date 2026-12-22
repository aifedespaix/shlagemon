import { describe, expect, it } from 'vitest'
import {
  columnBoxes,
  defaultSidebarState,
  FOLDED_HEIGHT,
  isColumnCollapsed,
  isSplit,
  normalizeSidebarState,
  snapRatio,
  TAB_SIZE,
  toggleFold,
} from './sidebarLayout'

const open = defaultSidebarState(1920, 1080)
const both = ['inventory', 'achievements'] as const

describe('sidebar layout', () => {
  it('starts with both panels on a large screen', () => {
    expect(open).toEqual({
      folded: { inventory: false, achievements: false },
      ratio: 0.6,
    })
  })

  it('starts put away on a narrow screen, without achievements on a short one', () => {
    expect(defaultSidebarState(1280, 720).folded).toEqual({ inventory: true, achievements: true })
    expect(defaultSidebarState(1600, 720).folded).toEqual({ inventory: false, achievements: true })
  })

  it('turns the former icon rail into a put away column', () => {
    expect(normalizeSidebarState({
      rail: true,
      folded: { inventory: false, achievements: false },
    }, open).folded)
      .toEqual({ inventory: true, achievements: true })
  })

  it('never opens or closes the other panel', () => {
    const one = toggleFold(open, 'inventory')
    expect(one.folded).toEqual({ inventory: true, achievements: false })
    const none = toggleFold(one, 'achievements')
    expect(none.folded).toEqual({ inventory: true, achievements: true })
    expect(isColumnCollapsed(both, none.folded)).toBe(true)
    expect(toggleFold(none, 'achievements').folded).toEqual({ inventory: true, achievements: false })
  })

  it('shares the height according to the ratio', () => {
    const boxes = columnBoxes(both, open.folded, open.ratio)
    expect(boxes.inventory?.height).toBe('calc(60% - 0.25rem / 2)')
    expect(boxes.achievements?.top).toBe('calc(60% + 0.25rem / 2)')
    expect(isSplit(both, open.folded)).toBe(true)
  })

  it('shrinks a put away panel to its title bar', () => {
    const folded = toggleFold(open, 'achievements').folded
    const boxes = columnBoxes(both, folded, open.ratio)
    expect(boxes.achievements?.height).toBe(FOLDED_HEIGHT)
    expect(boxes.inventory?.height).toBe(`calc(100% - ${FOLDED_HEIGHT} - 0.25rem)`)
    expect(isSplit(both, folded)).toBe(false)
  })

  it('turns every panel into a square tab when the column is put away', () => {
    const boxes = columnBoxes(both, { inventory: true, achievements: true }, 0.6)
    expect(boxes.inventory?.width).toBe(TAB_SIZE)
    expect(boxes.achievements?.height).toBe(TAB_SIZE)
    expect(boxes.achievements?.top).not.toBe(boxes.inventory?.top)
  })

  it('gives the whole height to a lone panel', () => {
    expect(columnBoxes(['achievements'], open.folded, 0.6)).toEqual({
      achievements: {
        left: '0px',
        top: '0px',
        width: '100%',
        height: '100%',
      },
    })
  })

  it('snaps the splitter to an edge by folding', () => {
    expect(snapRatio(0.1)).toEqual({ ratio: 0.6, fold: 'inventory' })
    expect(snapRatio(0.9)).toEqual({ ratio: 0.6, fold: 'achievements' })
    expect(snapRatio(0.45)).toEqual({ ratio: 0.45, fold: null })
  })
})
