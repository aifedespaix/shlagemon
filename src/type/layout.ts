/**
 * Types of the game screen layout system.
 *
 * The game screen is a grid with three layers:
 * - the **base** layer: the game scene, the side tool panels (inventory, dex,
 *   achievements) and the player information bar, each in its own cell;
 * - the **activity** layer: rich interfaces (shop, arena, dojo…) laid over the
 *   scene, the scene stays mounted underneath;
 * - the **expanded** layer: a tool panel enlarged on demand, above everything.
 *
 * The center never splits: it shows the scene (village or fight) or the map.
 * On mobile, the other tools float over the scene as a bottom sheet.
 */

/** Panels that render the game scene, one at a time. */
export const SCENE_PANELS = [
  'village',
  'battle',
  'trainerBattle',
  'laboratory',
  'villageF',
] as const
export type ScenePanel = typeof SCENE_PANELS[number]

/** Panels that are laid over the scene as a full screen interface. */
export const ACTIVITY_PANELS = [
  'shop',
  'miniGame',
  'arena',
  'poulailler',
  'dojo',
  'breeding',
  'bar',
  'factory',
  'casino',
  'emmosuce',
  'restHome',
  'couch',
  'palombiere',
  'nightclub',
  'workbench',
] as const
export type ActivityPanel = typeof ACTIVITY_PANELS[number]

/** Content of the activity layer: an activity panel or the story dialogs. */
export type ActivityContent = ActivityPanel | 'dialog'

/** Tool panels, consulted while playing. */
export const TOOL_PANELS = [
  'inventory',
  'achievements',
  'map',
  'dex',
  'notifications',
] as const
export type ToolPanelId = typeof TOOL_PANELS[number]

/** Every panel placed on the layout grid. */
export type LayoutPanelId = 'infos' | 'scene' | 'activity' | 'strip' | ToolPanelId

/** Screen family, each one has its own grid. */
export type LayoutBreakpoint = 'mobile' | 'desktop'

/** Columns of the desktop grid, from left to right. */
export type LayoutColumn = 'left' | 'center' | 'right'

/** Stacking layer of a placed panel. */
export type LayoutLayer = 'base' | 'activity' | 'expanded'

/** Everything the grid needs to know to place the panels. */
export interface LayoutScene {
  breakpoint: LayoutBreakpoint
  /** Whether the player information bar is shown. */
  showInfos: boolean
  /** Scene content, `null` when no scene is shown. */
  scene: ScenePanel | null
  /** Activity content, `null` when no activity is open. */
  activity: ActivityContent | null
  /** Visible tool panels. On mobile, at most one. */
  tools: readonly ToolPanelId[]
  /** Tool panel enlarged over the others, if any. Must be listed in `tools`. */
  expanded: ToolPanelId | null
  /** Desktop: side columns whose panels are all put away, reduced to a strip of icons. */
  collapsed?: { left?: boolean, right?: boolean }
  /**
   * A fight runs hidden behind a tool (mobile) or the map (both): a thin strip
   * above it keeps both HP bars in sight.
   */
  fightStrip?: boolean
}

/** Position of one panel on the grid. */
export interface PanelPlacement {
  /** CSS `grid-area` value (`row-start / column-start / row-end / column-end`). */
  area: string
  layer: LayoutLayer
  /** Whether a panel of an upper layer lies over this one. */
  covered: boolean
}

/** Grid template and panel placements computed from a {@link LayoutScene}. */
export interface LayoutGrid {
  columns: string
  rows: string
  placements: Partial<Record<LayoutPanelId, PanelPlacement>>
}
