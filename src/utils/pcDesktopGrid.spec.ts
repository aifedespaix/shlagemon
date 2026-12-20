import { describe, expect, it } from 'vitest'
import { cellAt, desktopGrid, layoutIcons } from './pcDesktopGrid'

describe('pc desktop grid', () => {
  it('flows icons down the columns', () => {
    const out = layoutIcons(['a', 'b', 'c'], {}, { cols: 3, rows: 2 })
    expect(out).toEqual({
      a: { col: 0, row: 0 },
      b: { col: 0, row: 1 },
      c: { col: 1, row: 0 },
    })
  })

  it('keeps the chosen cell and moves the others around it', () => {
    const out = layoutIcons(['a', 'b'], {
      b: { col: 0, row: 0 },
    }, { cols: 3, rows: 2 })
    expect(out.b).toEqual({ col: 0, row: 0 })
    expect(out.a).toEqual({ col: 0, row: 1 })
  })

  it('pulls a cell outside the grid back inside, without overlapping', () => {
    const out = layoutIcons(['a', 'b'], {
      a: { col: 9, row: 9 },
      b: { col: 9, row: 9 },
    }, { cols: 2, rows: 2 })
    expect(out.a).toEqual({ col: 1, row: 1 })
    expect(out.b).not.toEqual(out.a)
  })

  it('grows the rows when there are too many icons', () => {
    expect(desktopGrid(100, 100, 10).rows).toBeGreaterThan(1)
  })

  it('finds the cell under a point', () => {
    const grid = { cols: 4, rows: 4 }
    expect(cellAt(0, 0, grid)).toEqual({ col: 0, row: 0 })
    expect(cellAt(9999, 9999, grid)).toEqual({ col: 3, row: 3 })
  })
})
