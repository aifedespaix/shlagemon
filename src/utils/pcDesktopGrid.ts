import type { PcSlot } from '~/stores/pcFiles'

/** Size of a cell of the desktop grid, in pixels. */
export const DESKTOP_CELL = { width: 84, height: 100, pad: 8 } as const

export interface DesktopGrid {
  cols: number
  rows: number
}

/** Cells that fit in a desktop of this size, and enough rows for `count` icons. */
export function desktopGrid(width: number, height: number, count = 0): DesktopGrid {
  const cols = Math.max(1, Math.floor((width - DESKTOP_CELL.pad) / DESKTOP_CELL.width))
  const fitRows = Math.max(1, Math.floor((height - DESKTOP_CELL.pad) / DESKTOP_CELL.height))
  return {
    cols,
    rows: Math.max(fitRows, Math.ceil(count / cols)),
  }
}

/**
 * Gives each icon a cell: the one the player chose when it is free, else the
 * first free cell going down the columns, from the left.
 */
export function layoutIcons(
  ids: readonly string[],
  chosen: Readonly<Record<string, PcSlot>>,
  grid: DesktopGrid,
): Record<string, PcSlot> {
  const key = (s: PcSlot) => `${s.col}:${s.row}`
  const used = new Set<string>()
  const out: Record<string, PcSlot> = {}
  const late: string[] = []
  for (const id of ids) {
    const want = chosen[id]
    if (want) {
      const slot = {
        col: Math.min(Math.max(want.col, 0), grid.cols - 1),
        row: Math.min(Math.max(want.row, 0), grid.rows - 1),
      }
      if (!used.has(key(slot))) {
        used.add(key(slot))
        out[id] = slot
        continue
      }
    }
    late.push(id)
  }
  let col = 0
  let row = 0
  for (const id of late) {
    while (used.has(key({ col, row }))) {
      row++
      if (row >= grid.rows) {
        row = 0
        col++
      }
    }
    out[id] = { col, row }
    used.add(key({ col, row }))
  }
  return out
}

/** Cell under a point of the desktop, kept inside the grid. */
export function cellAt(x: number, y: number, grid: DesktopGrid): PcSlot {
  return {
    col: Math.min(Math.max(Math.floor((x - DESKTOP_CELL.pad) / DESKTOP_CELL.width), 0), grid.cols - 1),
    row: Math.min(Math.max(Math.floor((y - DESKTOP_CELL.pad) / DESKTOP_CELL.height), 0), grid.rows - 1),
  }
}
