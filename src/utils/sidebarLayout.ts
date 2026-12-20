import type { CSSProperties } from 'vue'
import type { ToolPanelId } from '~/type/layout'

/** Tool panels stacked in the left sidebar of the desktop layout. */
export const SIDEBAR_TOOLS = ['inventory', 'achievements'] as const satisfies readonly ToolPanelId[]
export type SidebarTool = typeof SIDEBAR_TOOLS[number]

/** What the player decided about the left sidebar. */
export interface SidebarState {
  /** Whether the column is reduced to its icon rail. */
  rail: boolean
  /** Panels reduced to their title bar. They are never both folded. */
  folded: Record<SidebarTool, boolean>
  /** Share of the height given to the first panel when both are open. */
  ratio: number
}

/** Width of the icon rail. */
export const RAIL_WIDTH = '3rem'
/** Space between the rail and the panels (grid gap). */
export const RAIL_OFFSET = '3.25rem'

/**
 * Width of each side column on desktop, the same on both sides so that the
 * center stays centered: 22rem at 1280 px, 20 vw in between, 32rem on very
 * wide screens, never more than a quarter of the screen. The left column
 * holds the rail inside it, so its panels are RAIL_OFFSET narrower.
 */
export const SIDE_WIDTH = 'min(clamp(22rem, 20vw, 32rem), 25%)'
/** Height of a folded panel: its title bar. */
export const FOLDED_HEIGHT = 'calc(2rem + 2px)'
export const DEFAULT_RATIO = 0.6
export const MIN_RATIO = 0.2
export const MAX_RATIO = 0.8

/** Screens at most this tall show a single panel by default. */
const SMALL_HEIGHT = 800
/** Screens at most this wide start with the column reduced to its rail. */
const NARROW_WIDTH = 1280

/**
 * Default state for a screen size: a short screen starts with only the first
 * panel open, a narrow one starts with the rail.
 *
 * @param width - Window width in pixels.
 * @param height - Window height in pixels.
 */
export function defaultSidebarState(width: number, height: number): SidebarState {
  return {
    rail: width <= NARROW_WIDTH,
    folded: { inventory: false, achievements: height <= SMALL_HEIGHT },
    ratio: DEFAULT_RATIO,
  }
}

function other(tool: SidebarTool): SidebarTool {
  return tool === 'inventory'
    ? 'achievements'
    : 'inventory'
}

/** Fixes a stored state: valid ratio, never both panels folded. */
export function normalizeSidebarState(state: Partial<SidebarState> | null | undefined, fallback: SidebarState): SidebarState {
  const ratio = typeof state?.ratio === 'number' && Number.isFinite(state.ratio)
    ? Math.min(MAX_RATIO, Math.max(MIN_RATIO, state.ratio))
    : fallback.ratio
  const folded = {
    inventory: state?.folded?.inventory ?? fallback.folded.inventory,
    achievements: state?.folded?.achievements ?? fallback.folded.achievements,
  }
  if (folded.inventory && folded.achievements)
    folded.achievements = false
  return { rail: state?.rail ?? fallback.rail, folded, ratio }
}

/** Folds or unfolds a panel. Folding the last open panel opens the other one. */
export function toggleFold(state: SidebarState, tool: SidebarTool): SidebarState {
  const folded = { ...state.folded, [tool]: !state.folded[tool] }
  if (folded.inventory && folded.achievements)
    folded[other(tool)] = false
  return { ...state, folded }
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

export interface SidebarPanelBox {
  /** Height of the panel, relative to its grid area. */
  height: string
  alignSelf: 'start' | 'end'
}

/**
 * Vertical box of each stacked panel inside the sidebar column. Both panels
 * share the same grid area, which keeps their heights animatable.
 *
 * @param present - Sidebar panels currently available, in display order.
 * @param state - Sidebar state.
 */
export function sidebarBoxes(present: readonly SidebarTool[], state: SidebarState): Partial<Record<SidebarTool, SidebarPanelBox>> {
  if (!present.length)
    return {}
  if (present.length === 1) {
    return {
      [present[0]]: { height: '100%', alignSelf: 'start' },
    }
  }
  const gap = '0.25rem'
  const { inventory, achievements } = state.folded
  if (inventory) {
    return {
      inventory: { height: FOLDED_HEIGHT, alignSelf: 'start' },
      achievements: { height: `calc(100% - ${FOLDED_HEIGHT} - ${gap})`, alignSelf: 'end' },
    }
  }
  if (achievements) {
    return {
      inventory: { height: `calc(100% - ${FOLDED_HEIGHT} - ${gap})`, alignSelf: 'start' },
      achievements: { height: FOLDED_HEIGHT, alignSelf: 'end' },
    }
  }
  const half = `calc(${gap} / 2)`
  return {
    inventory: { height: `calc(${state.ratio * 100}% - ${half})`, alignSelf: 'start' },
    achievements: { height: `calc(${(1 - state.ratio) * 100}% - ${half})`, alignSelf: 'end' },
  }
}

/** Whether both panels are open and share the height, so a splitter makes sense. */
export function isSplit(present: readonly SidebarTool[], state: SidebarState): boolean {
  return present.length === 2 && !state.folded.inventory && !state.folded.achievements
}

/** Inline style of a panel from its box. */
export function boxStyle(box: SidebarPanelBox | undefined): CSSProperties {
  return box
    ? { height: box.height, alignSelf: box.alignSelf }
    : {}
}
