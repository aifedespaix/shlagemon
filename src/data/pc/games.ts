import type { BarVillageId } from '~/data/bar/bars'
import type { LootTierId } from '~/type/lootbox'

/**
 * Games of the village computers. Every game has three levels that can be
 * played in any order; a level pays loot boxes once a day. The scale below is
 * the only place that sets the rewards (see `docs/pc-games.md`).
 */

export type PcGameId = 'mines' | 'ricochet' | 'picross' | 'lights' | 'sokoban' | 'sudoku' | 'chess'

export const PC_GAME_LEVELS = [1, 2, 3] as const
export type PcGameLevel = typeof PC_GAME_LEVELS[number]

export interface PcGameDef {
  readonly id: PcGameId
  /** Icon class of the desktop shortcut. */
  readonly icon: string
  /** Colour of the shortcut tile. */
  readonly tile: string
  /** Size of the window on a wide screen. */
  readonly width: number
  readonly height: number
  /** Level of the boxes given. */
  readonly tier: LootTierId
  /**
   * Boxes given by each level. A quick game gives 1, 2 and 3; a game that
   * takes longer to solve gives more (minutes of play noted for each level).
   */
  readonly boxes: Readonly<Record<PcGameLevel, number>>
  /** Rough play time of each level, in minutes: why the scale is what it is. */
  readonly minutes: Readonly<Record<PcGameLevel, number>>
}

export const pcGames: Record<PcGameId, PcGameDef> = {
  mines: {
    id: 'mines',
    icon: 'i-mdi:emoticon-poop',
    tile: 'bg-emerald-600',
    width: 620,
    height: 700,
    tier: 'normal',
    boxes: { 1: 1, 2: 2, 3: 3 },
    minutes: { 1: 2, 2: 5, 3: 10 },
  },
  ricochet: {
    id: 'ricochet',
    icon: 'i-mdi:robot-excited',
    tile: 'bg-indigo-600',
    width: 560,
    height: 700,
    tier: 'normal',
    boxes: { 1: 1, 2: 2, 3: 3 },
    minutes: { 1: 2, 2: 5, 3: 10 },
  },
  lights: {
    id: 'lights',
    icon: 'i-mdi:lightbulb-group',
    tile: 'bg-amber-500',
    width: 480,
    height: 640,
    tier: 'normal',
    boxes: { 1: 1, 2: 2, 3: 3 },
    minutes: { 1: 1, 2: 3, 3: 6 },
  },
  sokoban: {
    id: 'sokoban',
    icon: 'i-mdi:warehouse',
    tile: 'bg-orange-700',
    width: 480,
    height: 680,
    tier: 'normal',
    boxes: { 1: 1, 2: 2, 3: 4 },
    minutes: { 1: 2, 2: 6, 3: 12 },
  },
  sudoku: {
    id: 'sudoku',
    icon: 'i-mdi:numeric',
    tile: 'bg-sky-700',
    width: 520,
    height: 700,
    tier: 'normal',
    boxes: { 1: 1, 2: 3, 3: 5 },
    minutes: { 1: 5, 2: 12, 3: 25 },
  },
  chess: {
    id: 'chess',
    icon: 'i-mdi:chess-knight',
    tile: 'bg-slate-700',
    width: 520,
    height: 680,
    tier: 'normal',
    boxes: { 1: 1, 2: 3, 3: 5 },
    minutes: { 1: 2, 2: 8, 3: 20 },
  },
  picross: {
    id: 'picross',
    icon: 'i-mdi:grid',
    tile: 'bg-rose-600',
    width: 620,
    height: 720,
    tier: 'normal',
    boxes: { 1: 1, 2: 3, 3: 5 },
    minutes: { 1: 2, 2: 7, 3: 15 },
  },
}

/**
 * Games on the computer of each village: one or two each, never the same game
 * twice. Quick games come first, long ones in the later villages.
 */
export const villageGames: Record<BarVillageId, readonly PcGameId[]> = {
  'village-veaux-du-gland': ['mines'],
  'village-boule': ['lights'],
  'village-paume': ['ricochet'],
  'village-caca-boudin': ['picross'],
  'village-cassos-land': ['sokoban'],
  'village-clitoland': ['sudoku'],
  'village-giga-schlag': ['chess'],
}

/** Boxes given by a level of a game. */
export function boxesFor(game: PcGameId, level: PcGameLevel): number {
  return pcGames[game].boxes[level]
}

/** Village that holds a game. */
export function villageOf(game: PcGameId): BarVillageId | undefined {
  return (Object.keys(villageGames) as BarVillageId[]).find(v => villageGames[v].includes(game))
}

/** Window size of each game on a wide screen. */
export const pcGameSizes = Object.fromEntries(
  Object.values(pcGames).map(g => [
    g.id,
    { width: g.width, height: g.height },
  ]),
) as Record<PcGameId, { width: number, height: number }>

/** Icon and tile colour of each game's desktop shortcut. */
export const pcGameLooks = Object.fromEntries(
  Object.values(pcGames).map(g => [
    g.id,
    { icon: g.icon, tile: g.tile },
  ]),
) as Record<PcGameId, { icon: string, tile: string }>
