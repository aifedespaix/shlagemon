import type { PcGameLevel } from '~/data/pc/games'
import { pick, randomInt, seededRandom, shuffled } from '~/utils/seededRandom'

/**
 * Rules of "Ricochet Robots": robots slide in a straight line until a wall or
 * another robot stops them. Bring the first robot onto the target in as few
 * moves as possible. Puzzles are generated from a seed and checked by a
 * breadth-first search, so they are always solvable and their best score is
 * known.
 */

export type Direction = 0 | 1 | 2 | 3
/** Up, right, down, left. */
export const DIRECTIONS: readonly Direction[] = [0, 1, 2, 3]
const DX = [0, 1, 0, -1] as const
const DY = [-1, 0, 1, 0] as const

export interface RicochetBoard {
  readonly size: number
  /** `east[i]`: a wall between cell i and the cell on its right. */
  readonly east: readonly boolean[]
  /** `south[i]`: a wall between cell i and the cell below it. */
  readonly south: readonly boolean[]
  /** Cell of the target, to be reached by the first robot. */
  readonly target: number
}

export interface RicochetPuzzle {
  readonly board: RicochetBoard
  /** Start cell of each robot; the first one must reach the target. */
  readonly robots: readonly number[]
  /** Fewest moves that solve the puzzle. */
  readonly optimal: number
  /** Moves allowed to win: the optimum plus a margin that shrinks with the level. */
  readonly par: number
}

export interface RicochetMove {
  readonly robot: number
  readonly dir: Direction
}

/** Size, robots, and best-score range of each level; `slack` moves over the optimum still win. */
export const RICOCHET_LEVELS: Record<PcGameLevel, { size: number, robots: number, min: number, max: number, slack: number }> = {
  1: {
    size: 8,
    robots: 2,
    min: 3,
    max: 5,
    slack: 3,
  },
  2: {
    size: 10,
    robots: 3,
    min: 5,
    max: 7,
    slack: 2,
  },
  3: {
    size: 12,
    robots: 4,
    min: 5,
    max: 7,
    slack: 1,
  },
}

/** Cell reached when a robot slides, given the wall layout and the other robots. */
export function slide(board: RicochetBoard, robots: readonly number[], robot: number, dir: Direction): number {
  const { size } = board
  const others = new Set(robots.filter((_, i) => i !== robot))
  let pos = robots[robot]
  for (;;) {
    const x = pos % size
    const y = Math.floor(pos / size)
    const nx = x + DX[dir]
    const ny = y + DY[dir]
    if (nx < 0 || ny < 0 || nx >= size || ny >= size)
      return pos
    const next = ny * size + nx
    if (others.has(next))
      return pos
    const blocked = dir === 1
      ? board.east[pos]
      : dir === 3
        ? board.east[next]
        : dir === 2
          ? board.south[pos]
          : board.south[next]
    if (blocked)
      return pos
    pos = next
  }
}

/** Robots after a move (the same array when the robot cannot move). */
export function moveRobot(board: RicochetBoard, robots: readonly number[], robot: number, dir: Direction): number[] {
  const to = slide(board, robots, robot, dir)
  const next = [...robots]
  next[robot] = to
  return next
}

/** Whether the first robot stands on the target. */
export function isSolved(board: RicochetBoard, robots: readonly number[]): boolean {
  return robots[0] === board.target
}

/**
 * Key of a position of the robots. The robots other than the first are
 * interchangeable for the search, so they are sorted.
 */
function keyOf(size: number, robots: readonly number[]): number {
  const n = size * size
  const rest = robots.slice(1).sort((a, b) => a - b)
  let key = robots[0]
  for (const r of rest)
    key = key * n + r
  return key
}

interface Search {
  /** Fewest moves for the first robot to stop on each cell. */
  readonly reach: Map<number, number>
  /** Parent of each state, to rebuild a solution. */
  readonly parent: Map<number, { from: number, move: RicochetMove, robots: number[] }>
  readonly start: number
}

const STATE_LIMIT = 300_000

/**
 * Breadth-first search from a start position, up to `maxDepth` moves.
 * Stops early at `goal` (a cell for the first robot) when given.
 */
function search(board: RicochetBoard, start: readonly number[], maxDepth: number, goal?: number): Search & { goalKey?: number } {
  const { size } = board
  const startKey = keyOf(size, start)
  const reach = new Map<number, number>()
  const parent: Search['parent'] = new Map()
  const seen = new Set<number>([startKey])
  let frontier: { key: number, robots: number[] }[] = [
    {
      key: startKey,
      robots: [...start],
    },
  ]
  let goalKey: number | undefined
  for (let depth = 1; depth <= maxDepth && frontier.length && seen.size < STATE_LIMIT; depth++) {
    const next: typeof frontier = []
    for (const { key, robots } of frontier) {
      for (let robot = 0; robot < robots.length; robot++) {
        for (const dir of DIRECTIONS) {
          const moved = moveRobot(board, robots, robot, dir)
          if (moved[robot] === robots[robot])
            continue
          const nk = keyOf(size, moved)
          if (seen.has(nk))
            continue
          seen.add(nk)
          parent.set(nk, {
            from: key,
            move: { robot, dir },
            robots: moved,
          })
          next.push({ key: nk, robots: moved })
          if (!reach.has(moved[0]) && moved[0] !== start[0])
            reach.set(moved[0], depth)
          if (goal !== undefined && moved[0] === goal && goalKey === undefined)
            goalKey = nk
        }
      }
    }
    if (goalKey !== undefined)
      break
    frontier = next
  }
  return {
    reach,
    parent,
    start: startKey,
    goalKey,
  }
}

/**
 * Shortest solution of a puzzle, or `null` when none exists within `maxDepth`
 * moves. Moves refer to the robots in their order at the start; because the
 * search treats the other robots as interchangeable, the moves are rebuilt by
 * replaying the path on the real robots.
 */
export function solve(board: RicochetBoard, robots: readonly number[], maxDepth = 12): RicochetMove[] | null {
  if (isSolved(board, robots))
    return []
  const found = search(board, robots, maxDepth, board.target)
  if (found.goalKey === undefined)
    return null
  const path: RicochetMove[] = []
  let key = found.goalKey
  while (key !== found.start) {
    const step = found.parent.get(key)!
    path.push(step.move)
    key = step.from
  }
  path.reverse()
  // The robots were relabelled by sorting: replay the path by position.
  const real = [...robots]
  const moves: RicochetMove[] = []
  let canon = [...robots]
  for (const step of path) {
    const robotCell = canon[step.robot]
    // Find which real robot stands on that cell (others are interchangeable).
    const index = real.indexOf(robotCell)
    moves.push({ robot: index, dir: step.dir })
    real[index] = slide(board, real, index, step.dir)
    canon = [...real]
  }
  return moves
}

/** Walls of a random board: lonely edges and corner pieces. */
function layWalls(size: number, random: () => number): { east: boolean[], south: boolean[] } {
  const east = Array.from<boolean>({ length: size * size }).fill(false)
  const south = Array.from<boolean>({ length: size * size }).fill(false)
  const corners = Math.round(size * size / 8)
  for (let i = 0; i < corners; i++) {
    const x = randomInt(random, size)
    const y = randomInt(random, size)
    const cell = y * size + x
    // A corner: one wall on a horizontal side, one on a vertical side.
    if (random() < 0.5 && x < size - 1)
      east[cell] = true
    else if (x > 0)
      east[cell - 1] = true
    if (random() < 0.5 && y < size - 1)
      south[cell] = true
    else if (y > 0)
      south[cell - size] = true
  }
  const edges = Math.round(size / 2)
  for (let i = 0; i < edges; i++) {
    const cell = randomInt(random, size * size)
    if (random() < 0.5 && cell % size < size - 1)
      east[cell] = true
    else if (Math.floor(cell / size) < size - 1)
      south[cell] = true
  }
  return { east, south }
}

/**
 * Generates the puzzle of a level for a seed: the same seed always gives the
 * same puzzle. The target is a cell the first robot can only reach in
 * `min` to `max` moves, so the best score is never trivial.
 */
export function generatePuzzle(level: PcGameLevel, seed: number): RicochetPuzzle {
  const config = RICOCHET_LEVELS[level]
  const random = seededRandom(seed)
  for (let attempt = 0; attempt < 200; attempt++) {
    const { size } = config
    const { east, south } = layWalls(size, random)
    const cells = shuffled(random, Array.from({ length: size * size }, (_, i) => i))
    const robots = cells.slice(0, config.robots)
    const draft: RicochetBoard = { size, east, south, target: -1 }
    const { reach } = search(draft, robots, config.max)
    const candidates = [...reach].filter(([, depth]) => depth >= config.min).map(([cell]) => cell)
    if (!candidates.length)
      continue
    const target = pick(random, candidates)
    const board: RicochetBoard = { size, east, south, target }
    const optimal = reach.get(target)!
    return {
      board,
      robots,
      optimal,
      par: optimal + config.slack,
    }
  }
  throw new Error('ricochet: no puzzle found')
}
