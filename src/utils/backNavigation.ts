import type { ActivityPanel, ScenePanel } from '~/type/layout'

/**
 * Back navigation by layers: the browser « back » (gesture, button, `history.back()`)
 * peels the screen one layer at a time instead of leaving the game.
 */

/** What is on screen when the player goes back, from the top layer down. */
export interface BackContext {
  /** A modal (`<dialog>`) is open, the quit confirmation included. */
  modalOpen: boolean
  /** A story dialog is on screen: it cannot be dismissed with « back ». */
  storyDialog: boolean
  /** Desktop: a sidebar tool opened as a flyout. */
  flyout: boolean
  /** The map replaces the scene. */
  mapOpen: boolean
  /** A card over the map (zone or village sheet) is open: closed before the map. */
  mapCard: boolean
  /** Mobile: a tool floats over the scene as a bottom sheet. */
  sheetOpen: boolean
  /** A tool panel is enlarged. */
  expandedTool: boolean
  /** A screen registered its own answer to « back » (`useBackLayer`). */
  layer: boolean
  /** Activity laid over the scene (shop, mini-game, arena…), `null` when none. */
  activity: ActivityPanel | null
  /** An arena fight is running. */
  arenaFighting: boolean
  /** Scene shown on the game screen. */
  scene: ScenePanel
  /** The player stands in a village (or the laboratory) hanging off a wild zone. */
  inVillage: boolean
  /** A zone trip is playing on the map. */
  traveling: boolean
}

export type BackAction
  = | 'close-modal'
    | 'ignore'
    | 'close-flyout'
    | 'close-map'
    | 'close-sheet'
    | 'collapse-tool'
    | 'layer'
    | 'leave-activity'
    | 'leave-village'
    | 'blocked-fight'
    | 'confirm-quit'

/**
 * Picks what « back » must do, the top layer first.
 *
 * @param ctx - What is currently on screen.
 */
export function resolveBack(ctx: BackContext): BackAction {
  if (ctx.modalOpen)
    return 'close-modal'
  if (ctx.storyDialog || ctx.traveling)
    return 'ignore'
  if (ctx.flyout)
    return 'close-flyout'
  if (ctx.mapOpen)
    return ctx.mapCard ? 'layer' : 'close-map'
  if (ctx.sheetOpen)
    return 'close-sheet'
  if (ctx.expandedTool)
    return 'collapse-tool'
  if (ctx.layer)
    return 'layer'
  if (ctx.activity)
    return ctx.arenaFighting ? 'blocked-fight' : 'leave-activity'
  if (ctx.scene === 'trainerBattle')
    return 'blocked-fight'
  if (ctx.inVillage)
    return 'leave-village'
  return 'confirm-quit'
}

/** Marker stored in `history.state` by the guard entry. */
export const BACK_GUARD_KEY = 'shlagemonBackGuard'

/** Whether a `history.state` value is the guard entry pushed by the game. */
export function isGuardState(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as Record<string, unknown>)[BACK_GUARD_KEY] === true
}

/**
 * State of the guard entry: a copy of the current one (vue-router keeps its own
 * bookkeeping there) with the guard marker.
 *
 * @param current - `history.state` of the entry the guard is pushed on.
 */
export function buildGuardState(current: unknown): Record<string, unknown> {
  const base = typeof current === 'object' && current !== null
    ? current as Record<string, unknown>
    : {}
  const position = typeof base.position === 'number'
    ? base.position + 1
    : undefined
  return {
    ...base,
    ...(position === undefined
      ? {}
      : { position, back: base.current }),
    [BACK_GUARD_KEY]: true,
  }
}
