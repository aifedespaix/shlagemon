import type { CSSProperties } from 'vue'
import type { ToolPanelId } from '~/type/layout'

/**
 * Side columns of the desktop layout. Every panel is either open or put away to
 * its title bar; when all the panels of a column are put away, the column
 * becomes a narrow strip where each panel is an icon tab. The same element goes
 * from one shape to the other, so CSS can animate it.
 */

/** Tool panels stacked in the left column. */
export const SIDEBAR_TOOLS = ['inventory', 'achievements'] as const satisfies readonly ToolPanelId[]
export type SidebarTool = typeof SIDEBAR_TOOLS[number]

/** What the player decided about the left column. */
export interface SidebarState {
  /** Panels put away. */
  folded: Record<SidebarTool, boolean>
  /** Share of the height given to the first panel when both are open. */
  ratio: number
}

/**
 * Width of an open side column, the same on both sides so that the center stays
 * centered: 22rem at 1280 px, 20 vw in between, 32rem on very wide screens,
 * never more than a quarter of the screen. Viewport units only: the value is
 * also the width of the panels inside the column, and it can be transitioned.
 */
export const SIDE_WIDTH = 'min(clamp(22rem, 20vw, 32rem), 25vw)'
/** Width of a column whose panels are all put away. */
export const STRIP_WIDTH = '3.25rem'
/** Side of the square icon tab of a panel in the strip. */
export const TAB_SIZE = '2.75rem'
/** Height of a folded panel: its title bar. */
export const FOLDED_HEIGHT = 'calc(2rem + 2px)'
/** Duration of the fold animation, in milliseconds (see `GameGrid.vue`). */
export const FOLD_MS = 360
export const DEFAULT_RATIO = 0.6
export const MIN_RATIO = 0.2
export const MAX_RATIO = 0.8

/** Screens at most this tall start without the achievements. */
const SMALL_HEIGHT = 800
/** Screens at most this wide start with the left column put away. */
const NARROW_WIDTH = 1280
const GAP = '0.25rem'

/**
 * Default state for a screen size: a short screen starts with only the first
 * panel open, a narrow one with the whole column put away.
 *
 * @param width - Window width in pixels.
 * @param height - Window height in pixels.
 */
export function defaultSidebarState(width: number, height: number): SidebarState {
  const narrow = width <= NARROW_WIDTH
  return {
    folded: { inventory: narrow, achievements: narrow || height <= SMALL_HEIGHT },
    ratio: DEFAULT_RATIO,
  }
}

/** A stored state may come from the former icon rail (`rail: true`). */
type StoredSidebarState = Partial<SidebarState> & { rail?: boolean }

/** Fixes a stored state: valid ratio, former rail turned into a put away column. */
export function normalizeSidebarState(state: StoredSidebarState | null | undefined, fallback: SidebarState): SidebarState {
  const ratio = typeof state?.ratio === 'number' && Number.isFinite(state.ratio)
    ? Math.min(MAX_RATIO, Math.max(MIN_RATIO, state.ratio))
    : fallback.ratio
  const folded = state?.rail
    ? { inventory: true, achievements: true }
    : {
        inventory: state?.folded?.inventory ?? fallback.folded.inventory,
        achievements: state?.folded?.achievements ?? fallback.folded.achievements,
      }
  return { folded, ratio }
}

/** Puts a panel away, or opens it again. The other one is never touched. */
export function toggleFold(state: SidebarState, tool: SidebarTool): SidebarState {
  return {
    ...state,
    folded: { ...state.folded, [tool]: !state.folded[tool] },
  }
}

/**
 * Ends a drag of the splitter: near an edge the nearest panel folds, otherwise
 * the ratio stays within its bounds.
 *
 * @param ratio - Ratio where the pointer was released.
 */
export function snapRatio(ratio: number): { ratio: number, fold: SidebarTool | null } {
  if (ratio < MIN_RATIO)
    return { ratio: DEFAULT_RATIO, fold: 'inventory' }
  if (ratio > MAX_RATIO)
    return { ratio: DEFAULT_RATIO, fold: 'achievements' }
  return { ratio, fold: null }
}

/** Box of a panel, relative to the grid area of its column. */
export interface PanelBox {
  left: string
  top: string
  width: string
  height: string
}

/** Whether every panel of a column is put away, which turns it into a strip. */
export function isColumnCollapsed<T extends string>(present: readonly T[], folded: Record<T, boolean>): boolean {
  return present.length > 0 && present.every(panel => folded[panel])
}

/** Whether both panels are open and share the height, so a splitter makes sense. */
export function isSplit<T extends string>(present: readonly T[], folded: Record<T, boolean>): boolean {
  return present.length === 2 && present.every(panel => !folded[panel])
}

/**
 * Boxes of the panels of a column (one or two, stacked). All panels share the
 * same grid area, which keeps every box animatable: full panel, title bar at
 * the top or bottom, or icon tab at the top of the strip.
 *
 * @param present - Panels of the column, in display order.
 * @param folded - Which panels are put away.
 * @param ratio - Share of the height of the first panel when both are open.
 */
export function columnBoxes<T extends string>(present: readonly T[], folded: Record<T, boolean>, ratio: number): Partial<Record<T, PanelBox>> {
  const boxes: Partial<Record<T, PanelBox>> = {}
  if (isColumnCollapsed(present, folded)) {
    present.forEach((panel, index) => {
      boxes[panel] = {
        left: GAP,
        top: `calc(${GAP} + ${index} * (${TAB_SIZE} + 0.5rem))`,
        width: TAB_SIZE,
        height: TAB_SIZE,
      }
    })
    return boxes
  }
  const full = (top: string, height: string): PanelBox => ({
    left: '0px',
    top,
    width: '100%',
    height,
  })
  if (present.length === 1) {
    boxes[present[0]] = full('0px', '100%')
    return boxes
  }
  const [first, second] = present
  if (first === undefined || second === undefined)
    return boxes
  if (folded[first]) {
    boxes[first] = full('0px', FOLDED_HEIGHT)
    boxes[second] = full(`calc(${FOLDED_HEIGHT} + ${GAP})`, `calc(100% - ${FOLDED_HEIGHT} - ${GAP})`)
  }
  else if (folded[second]) {
    boxes[first] = full('0px', `calc(100% - ${FOLDED_HEIGHT} - ${GAP})`)
    boxes[second] = full(`calc(100% - ${FOLDED_HEIGHT})`, FOLDED_HEIGHT)
  }
  else {
    boxes[first] = full('0px', `calc(${ratio * 100}% - ${GAP} / 2)`)
    boxes[second] = full(`calc(${ratio * 100}% + ${GAP} / 2)`, `calc(${(1 - ratio) * 100}% - ${GAP} / 2)`)
  }
  return boxes
}

/** Inline style of a panel from its box. */
export function boxStyle(box: PanelBox | undefined): CSSProperties {
  return box
    ? {
        ...box,
        position: 'relative',
        alignSelf: 'start',
        justifySelf: 'start',
      }
    : {}
}
