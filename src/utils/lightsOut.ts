import type { PcGameLevel } from '~/data/pc/games'
import { seededRandom, shuffled } from '~/utils/seededRandom'

/**
 * Rules of "Lights Out": pressing a cell flips it and its four neighbours.
 * Turn every light off. Puzzles are made by pressing random cells on a dark
 * board, so they are always solvable (pressing the same cells again solves it).
 */

/** Size of the board and number of presses mixed in, for each level. */
export const LIGHTS_LEVELS: Record<PcGameLevel, { size: number, presses: number }> = {
  1: { size: 4, presses: 4 },
  2: { size: 5, presses: 8 },
  3: { size: 6, presses: 14 },
}

/** The board after a press (the same board is not modified). */
export function press(lights: readonly boolean[], size: number, index: number): boolean[] {
  const next = [...lights]
  const x = index % size
  const y = Math.floor(index / size)
  const flip = (cx: number, cy: number) => {
    if (cx >= 0 && cy >= 0 && cx < size && cy < size)
      next[cy * size + cx] = !next[cy * size + cx]
  }
  flip(x, y)
  flip(x - 1, y)
  flip(x + 1, y)
  flip(x, y - 1)
  flip(x, y + 1)
  return next
}

/** Whether every light is off. */
export function isDark(lights: readonly boolean[]): boolean {
  return lights.every(l => !l)
}

export interface LightsPuzzle {
  readonly size: number
  /** Lights on at the start. */
  readonly lights: readonly boolean[]
  /** Cells that solve it when pressed once each. */
  readonly solution: readonly number[]
}

/**
 * The puzzle of a level for a seed: the same seed gives the same puzzle.
 * Cells are pressed once each (a press twice cancels), so the solution is
 * at most `presses` long; a board that is already dark is mixed again.
 */
export function generateLights(level: PcGameLevel, seed: number): LightsPuzzle {
  const { size, presses } = LIGHTS_LEVELS[level]
  const random = seededRandom(seed)
  for (let attempt = 0; attempt < 50; attempt++) {
    const cells = shuffled(random, Array.from({ length: size * size }, (_, i) => i)).slice(0, presses)
    let lights: boolean[] = Array.from<boolean>({ length: size * size }).fill(false)
    for (const cell of cells)
      lights = press(lights, size, cell)
    // Enough lights to be a real puzzle.
    if (lights.filter(Boolean).length >= Math.min(4, size)) {
      return {
        size,
        lights,
        solution: cells.sort((a, b) => a - b),
      }
    }
  }
  return {
    size,
    lights: press(Array.from<boolean>({ length: size * size }).fill(false), size, 0),
    solution: [0],
  }
}
