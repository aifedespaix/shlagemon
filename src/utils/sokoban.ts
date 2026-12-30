import type { PcGameLevel } from '~/data/pc/games'
import { pick, randomInt, seededRandom, shuffled } from '~/utils/seededRandom'

/**
 * Rules of the Sokoban ("Pousse-bouse"): push every crate onto a goal. The
 * player pushes one crate at a time and never pulls. Levels are built by
 * playing a solved room backwards (pulling crates away from their goals), so
 * they are always solvable and a solution is known.
 */

/** Up, right, down, left. */
export type Dir = 0 | 1 | 2 | 3
const DX = [0, 1, 0, -1] as const
const DY = [-1, 0, 1, 0] as const

export interface SokobanRoom {
  readonly width: number
  readonly height: number
  /** `true` where there is a wall. */
  readonly walls: readonly boolean[]
  readonly goals: readonly number[]
}

export interface SokobanState {
  readonly player: number
  readonly crates: readonly number[]
}

export interface SokobanPuzzle {
  readonly room: SokobanRoom
  readonly start: SokobanState
  /** A solution, as the moves of the player. */
  readonly solution: readonly Dir[]
}

/** Room size, crates, and the number of pulls of each level. */
export const SOKOBAN_LEVELS: Record<PcGameLevel, { size: number, crates: number, pulls: number }> = {
  1: { size: 6, crates: 2, pulls: 8 },
  2: { size: 7, crates: 3, pulls: 14 },
  3: { size: 8, crates: 4, pulls: 22 },
}

/** Cell next to another one in a direction, or -1 outside the room. */
export function step(room: Pick<SokobanRoom, 'width' | 'height'>, cell: number, dir: Dir): number {
  const x = (cell % room.width) + DX[dir]
  const y = Math.floor(cell / room.width) + DY[dir]
  return x < 0 || y < 0 || x >= room.width || y >= room.height
    ? -1
    : y * room.width + x
}

/**
 * The state after the player moves, or `null` when the move is not possible
 * (wall, or a crate that cannot be pushed).
 */
export function move(room: SokobanRoom, state: SokobanState, dir: Dir): SokobanState | null {
  const to = step(room, state.player, dir)
  if (to === -1 || room.walls[to])
    return null
  const index = state.crates.indexOf(to)
  if (index === -1)
    return { player: to, crates: state.crates }
  const beyond = step(room, to, dir)
  if (beyond === -1 || room.walls[beyond] || state.crates.includes(beyond))
    return null
  const crates = [...state.crates]
  crates[index] = beyond
  return { player: to, crates }
}

/**
 * Shortest walk to a cell without pushing any crate, or `null` when the cell is
 * a wall, holds a crate or cannot be reached.
 */
export function pathTo(room: SokobanRoom, state: SokobanState, target: number): Dir[] | null {
  const paths = new Map<number, Dir[]>([
    [state.player, []],
  ])
  const queue = [state.player]
  for (const cell of queue) {
    if (cell === target)
      return paths.get(cell)!
    for (const dir of [0, 1, 2, 3] as const) {
      const next = step(room, cell, dir)
      if (next === -1 || room.walls[next] || state.crates.includes(next) || paths.has(next))
        continue
      paths.set(next, [
        ...paths.get(cell)!,
        dir,
      ])
      queue.push(next)
    }
  }
  return null
}

/** Whether every crate is on a goal. */
export function isSolved(room: SokobanRoom, state: SokobanState): boolean {
  return state.crates.every(c => room.goals.includes(c))
}

/** Whether every free cell of a room can be reached from one another. */
function connected(walls: readonly boolean[], width: number, height: number): boolean {
  const free = walls.map((w, i) => (w
    ? -1
    : i)).filter(i => i !== -1)
  if (!free.length)
    return false
  const seen = new Set<number>([free[0]])
  const queue = [free[0]]
  while (queue.length) {
    const cell = queue.pop()!
    for (const dir of [0, 1, 2, 3] as const) {
      const next = step({ width, height }, cell, dir)
      if (next !== -1 && !walls[next] && !seen.has(next)) {
        seen.add(next)
        queue.push(next)
      }
    }
  }
  return seen.size === free.length
}

/**
 * The puzzle of a level for a seed: the same seed gives the same puzzle.
 * The room gets a few wall blocks, crates start on the goals, then the player
 * pulls them away; the pulls undone are the solution.
 */
export function generateSokoban(level: PcGameLevel, seed: number): SokobanPuzzle {
  const { size, crates: count, pulls } = SOKOBAN_LEVELS[level]
  const random = seededRandom(seed)
  for (let attempt = 0; attempt < 200; attempt++) {
    const walls = Array.from<boolean>({ length: size * size }).fill(false)
    for (let i = 0; i < Math.floor(size / 2); i++)
      walls[randomInt(random, size * size)] = true
    if (!connected(walls, size, size))
      continue
    const free = walls.map((w, i) => (w
      ? -1
      : i)).filter(i => i !== -1)
    if (free.length < count * 4)
      continue
    const goals = shuffled(random, free).slice(0, count).sort((a, b) => a - b)
    const room: SokobanRoom = {
      width: size,
      height: size,
      walls,
      goals,
    }
    // Play backwards: the player walks and pulls crates, never into a wall or another crate.
    let player = pick(random, free.filter(c => !goals.includes(c)))
    let crates = [...goals]
    const backwards: Dir[] = []
    let done = 0
    const isFree = (cell: number) => cell !== -1 && !walls[cell] && !crates.includes(cell)
    for (let turn = 0; turn < pulls * 40 && done < pulls; turn++) {
      // Forward, the player moved in `dir`; backwards, they step the other way.
      const dir = randomInt(random, 4) as Dir
      const behind = step(room, player, ((dir + 2) % 4) as Dir)
      const ahead = step(room, player, dir)
      if (!isFree(behind))
        continue
      const pull = ahead !== -1 && crates.includes(ahead)
      if (pull) {
        // The crate in front of the player follows them as they step back.
        crates = crates.map(c => (c === ahead
          ? player
          : c))
        done++
      }
      else if (random() < 0.5) {
        continue
      }
      player = behind
      backwards.push(dir)
    }
    if (done < pulls || crates.every(c => goals.includes(c)))
      continue
    return {
      room,
      start: { player, crates },
      solution: backwards.reverse(),
    }
  }
  throw new Error('sokoban: no puzzle found')
}
