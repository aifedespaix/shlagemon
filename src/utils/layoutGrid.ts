import type {
  ActivityContent,
  LayoutColumn,
  LayoutGrid,
  LayoutLayer,
  LayoutPanelId,
  LayoutScene,
  PanelPlacement,
  ToolPanelId,
} from '~/type/layout'
import { RAIL_OFFSET, RAIL_WIDTH } from '~/utils/sidebarLayout'

/** A rectangle of the grid, expressed with grid line numbers (end excluded). */
interface GridRect {
  rowStart: number
  rowEnd: number
  colStart: number
  colEnd: number
}

interface RawPlacement {
  rect: GridRect
  layer: LayoutLayer
}

const COLUMN_ORDER: readonly LayoutColumn[] = ['left', 'center', 'right']

const SIDE_COLUMN = 'minmax(0, min(20rem, 25%))'
/** Left column: the icon rail, then the panels. */
const LEFT_COLUMN = `minmax(0, calc(min(20rem, 25%) + ${RAIL_OFFSET}))`
const RAIL_COLUMN = RAIL_WIDTH
const CENTER_COLUMN = 'minmax(0, 1fr)'
const MAIN_ROW = 'minmax(0, 3fr)'
const SECONDARY_ROW = 'minmax(0, 2fr)'
const FULL_ROW = 'minmax(0, 1fr)'
/** Mobile split: the scene and the bottom tool get exactly the same height. */
const MOBILE_HALF_ROW = 'minmax(0, 1fr)'

/** Columns covered by each activity on desktop, from the first to the last. */
const DESKTOP_ACTIVITY_SPAN: Record<ActivityContent, readonly [LayoutColumn, LayoutColumn]> = {
  shop: ['center', 'right'],
  arena: ['left', 'center'],
  dojo: ['left', 'center'],
  breeding: ['left', 'center'],
  poulailler: ['left', 'center'],
  bar: ['center', 'right'],
  factory: ['left', 'center'],
  miniGame: ['left', 'right'],
  dialog: ['center', 'center'],
}

/** Columns covered by each expanded tool on desktop. */
const DESKTOP_EXPANDED_SPAN: Record<ToolPanelId, readonly [LayoutColumn, LayoutColumn]> = {
  inventory: ['left', 'center'],
  achievements: ['left', 'center'],
  map: ['center', 'right'],
  dex: ['center', 'right'],
}

const LAYER_RANK: Record<LayoutLayer, number> = { base: 0, activity: 1, expanded: 2 }

function toArea(rect: GridRect): string {
  return `${rect.rowStart} / ${rect.colStart} / ${rect.rowEnd} / ${rect.colEnd}`
}

function intersects(a: GridRect, b: GridRect): boolean {
  return a.rowStart < b.rowEnd && b.rowStart < a.rowEnd
    && a.colStart < b.colEnd && b.colStart < a.colEnd
}

/**
 * Marks every panel lying under a panel of an upper layer as covered and
 * serializes the rectangles to CSS grid areas.
 */
function finalize(raw: Partial<Record<LayoutPanelId, RawPlacement>>): LayoutGrid['placements'] {
  const entries = Object.entries(raw) as [LayoutPanelId, RawPlacement][]
  const placements: LayoutGrid['placements'] = {}
  for (const [id, placement] of entries) {
    const covered = entries.some(([otherId, other]) =>
      otherId !== id
      && LAYER_RANK[other.layer] > LAYER_RANK[placement.layer]
      && intersects(other.rect, placement.rect),
    )
    placements[id] = {
      area: toArea(placement.rect),
      layer: placement.layer,
      covered,
    } satisfies PanelPlacement
  }
  return placements
}

/**
 * Mobile grid: one column, the scene on top and at most one tool below it.
 * Activities replace the scene in place, expanded tools take the whole height
 * under the information bar.
 */
function computeMobile(scene: LayoutScene): LayoutGrid {
  const tool = scene.tools[0] ?? null
  const bottomTool = tool

  const rows: string[] = []
  if (scene.showInfos)
    rows.push('auto')
  // Expanded tool over a running fight: a thin strip keeps both HP bars in sight.
  const stripRow = scene.fightStrip && tool && scene.expanded === tool
    ? rows.length + 1
    : null
  if (stripRow)
    rows.push('auto')
  const top = rows.length + 1
  rows.push(bottomTool ? MOBILE_HALF_ROW : FULL_ROW)
  if (bottomTool)
    rows.push(MOBILE_HALF_ROW)
  const end = rows.length + 1

  const full = (rowStart: number, rowEnd: number): GridRect => ({
    rowStart,
    rowEnd,
    colStart: 1,
    colEnd: 2,
  })
  const sceneRect = full(top, top + 1)
  const raw: Partial<Record<LayoutPanelId, RawPlacement>> = {}

  if (scene.showInfos) {
    raw.infos = {
      rect: full(1, 2),
      layer: 'base',
    }
  }
  if (stripRow) {
    raw.strip = {
      rect: full(stripRow, stripRow + 1),
      layer: 'expanded',
    }
  }
  if (scene.scene)
    raw.scene = { rect: sceneRect, layer: 'base' }
  if (scene.activity)
    raw.activity = { rect: sceneRect, layer: 'activity' }
  if (tool) {
    raw[tool] = scene.expanded === tool || !bottomTool
      ? {
          rect: full(top, end),
          layer: 'expanded',
        }
      : {
          rect: full(top + 1, end),
          layer: 'base',
        }
  }

  return {
    columns: CENTER_COLUMN,
    rows: rows.join(' '),
    placements: finalize(raw),
  }
}

/**
 * Desktop grid: up to three columns. Inventory and achievements on the left,
 * the scene and the map in the center, the dex on the right. Activities and
 * expanded tools span several columns and leave the others usable.
 */
function computeDesktop(scene: LayoutScene): LayoutGrid {
  const has = (tool: ToolPanelId) => scene.tools.includes(tool)
  const columns = COLUMN_ORDER.filter(column =>
    column === 'center'
    || (column === 'left' && (has('inventory') || has('achievements')))
    || (column === 'right' && has('dex')),
  )
  const columnStart = (column: LayoutColumn) => columns.indexOf(column) + 1

  /** Grid lines spanning the present columns between two columns, inclusive. */
  function span(from: LayoutColumn, to: LayoutColumn): Pick<GridRect, 'colStart' | 'colEnd'> {
    const first = COLUMN_ORDER.indexOf(from)
    const last = COLUMN_ORDER.indexOf(to)
    const present = columns.filter((column) => {
      const index = COLUMN_ORDER.indexOf(column)
      return index >= first && index <= last
    })
    if (!present.length) {
      return {
        colStart: columnStart('center'),
        colEnd: columnStart('center') + 1,
      }
    }
    return {
      colStart: columnStart(present[0]),
      colEnd: columnStart(present[present.length - 1]) + 1,
    }
  }

  const rows: string[] = []
  if (scene.showInfos)
    rows.push('auto')
  const top = rows.length + 1
  rows.push(MAIN_ROW, SECONDARY_ROW)
  const bottom = top + 1
  const end = top + 2

  const raw: Partial<Record<LayoutPanelId, RawPlacement>> = {}
  const base = (rowStart: number, rowEnd: number, column: LayoutColumn): RawPlacement => ({
    rect: {
      rowStart,
      rowEnd,
      ...span(column, column),
    },
    layer: 'base',
  })

  if (columns.includes('left')) {
    raw.rail = {
      rect: {
        rowStart: top,
        rowEnd: end,
        ...span('left', 'left'),
      },
      layer: 'base',
    }
  }
  if (scene.showInfos) {
    raw.infos = {
      rect: {
        rowStart: 1,
        rowEnd: 2,
        colStart: 1,
        colEnd: columns.length + 1,
      },
      layer: 'base',
    }
  }
  // Both left panels share the whole column: the sidebar state sets their heights.
  if (has('inventory'))
    raw.inventory = base(top, end, 'left')
  if (has('achievements'))
    raw.achievements = base(top, end, 'left')
  if (has('dex'))
    raw.dex = base(top, end, 'right')
  if (scene.scene) {
    raw.scene = base(top, has('map')
      ? bottom
      : end, 'center')
  }
  if (has('map'))
    raw.map = base(bottom, end, 'center')

  if (scene.activity) {
    const [from, to] = DESKTOP_ACTIVITY_SPAN[scene.activity]
    raw.activity = {
      rect: {
        rowStart: top,
        rowEnd: end,
        ...span(from, to),
      },
      layer: 'activity',
    }
  }
  if (scene.expanded && has(scene.expanded)) {
    const [from, to] = DESKTOP_EXPANDED_SPAN[scene.expanded]
    raw[scene.expanded] = {
      rect: {
        rowStart: top,
        rowEnd: end,
        ...span(from, to),
      },
      layer: 'expanded',
    }
  }

  return {
    columns: columns.map((column) => {
      if (column === 'center')
        return CENTER_COLUMN
      if (column === 'left')
        return scene.railed ? RAIL_COLUMN : LEFT_COLUMN
      return SIDE_COLUMN
    }).join(' '),
    rows: rows.join(' '),
    placements: finalize(raw),
  }
}

/**
 * Computes the grid template and the position of every visible panel.
 *
 * Pure function: the same scene always yields the same grid, which keeps the
 * layout predictable and lets view transitions animate between two states.
 *
 * @param scene - What is currently shown.
 * @returns The grid template and the placement of each visible panel.
 */
export function computeLayoutGrid(scene: LayoutScene): LayoutGrid {
  return scene.breakpoint === 'mobile'
    ? computeMobile(scene)
    : computeDesktop(scene)
}
