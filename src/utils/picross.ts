import type { PcGameLevel } from '~/data/pc/games'
import { hashSeed, seededRandom } from '~/utils/seededRandom'

/**
 * Rules of the Picross (nonogram): fill the cells of a grid so that every
 * row and column shows the lengths of its runs of filled cells, in order.
 * Puzzles are drawn from a seed and kept only when they can be solved by logic
 * alone, line by line, so no guessing is ever needed.
 */

/** State of a cell the player sees: empty, filled, or crossed as "known empty". */
export type PicrossMark = 0 | 1 | 2

export interface PicrossPuzzle {
  readonly size: number
  /** Cells row by row; `true` where the picture is filled. */
  readonly solution: readonly boolean[]
  /** Runs of filled cells of each row, from left to right. */
  readonly rows: readonly (readonly number[])[]
  /** Runs of filled cells of each column, from top to bottom. */
  readonly cols: readonly (readonly number[])[]
}

/** Size of the grid of each level. */
export const PICROSS_SIZES: Record<PcGameLevel, number> = { 1: 5, 2: 10, 3: 12 }

/** Runs of filled cells of a line; an empty line is `[0]`. */
export function cluesOf(line: readonly boolean[]): number[] {
  const out: number[] = []
  let run = 0
  for (const filled of line) {
    if (filled) {
      run++
    }
    else if (run) {
      out.push(run)
      run = 0
    }
  }
  if (run)
    out.push(run)
  return out.length
    ? out
    : [0]
}

function sameClues(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((n, i) => n === b[i])
}

/** Row `y` of a row-major grid. */
function rowOf<T>(cells: readonly T[], size: number, y: number): T[] {
  return cells.slice(y * size, (y + 1) * size)
}

/** Column `x` of a row-major grid. */
function colOf<T>(cells: readonly T[], size: number, x: number): T[] {
  return Array.from({ length: size }, (_, y) => cells[y * size + x])
}

/** Puzzle built around a picture. */
export function puzzleFromSolution(size: number, solution: readonly boolean[]): PicrossPuzzle {
  return {
    size,
    solution,
    rows: Array.from({ length: size }, (_, y) => cluesOf(rowOf(solution, size, y))),
    cols: Array.from({ length: size }, (_, x) => cluesOf(colOf(solution, size, x))),
  }
}

/** Whether a grid of marks shows the clues of every row and column (the picture itself may differ). */
export function isSolved(puzzle: PicrossPuzzle, marks: readonly PicrossMark[]): boolean {
  const { size } = puzzle
  const filled = marks.map(m => m === 1)
  for (let i = 0; i < size; i++) {
    if (!sameClues(cluesOf(rowOf(filled, size, i)), puzzle.rows[i]))
      return false
    if (!sameClues(cluesOf(colOf(filled, size, i)), puzzle.cols[i]))
      return false
  }
  return true
}

/** Whether the filled cells of one line already show its clues. */
export function lineDone(clues: readonly number[], line: readonly PicrossMark[]): boolean {
  return sameClues(cluesOf(line.map(m => m === 1)), clues)
}

/** Knowledge about a cell while solving: -1 unknown, 0 empty, 1 filled. */
type Known = -1 | 0 | 1

/**
 * Cells a line forces, given what is already known: tries every placement of
 * its runs that agrees with the known cells, and keeps what is common to all.
 * Returns `null` when no placement fits.
 */
export function solveLine(clues: readonly number[], known: readonly Known[]): Known[] | null {
  const n = known.length
  const runs = clues[0] === 0
    ? []
    : clues
  const canBeFilled = Array.from<boolean>({ length: n }).fill(false)
  const canBeEmpty = Array.from<boolean>({ length: n }).fill(false)
  let found = false
  // Cells in [from, to) must be empty; checks them against what is known.
  const emptyOk = (from: number, to: number) => {
    for (let i = from; i < to; i++) {
      if (known[i] === 1)
        return false
    }
    return true
  }
  const place = (pos: number, k: number, filled: number[]) => {
    if (k === runs.length) {
      if (!emptyOk(pos, n))
        return
      found = true
      const mask = new Set(filled)
      for (let i = 0; i < n; i++) {
        if (mask.has(i))
          canBeFilled[i] = true
        else
          canBeEmpty[i] = true
      }
      return
    }
    const run = runs[k]
    const rest = runs.slice(k + 1).reduce((sum, r) => sum + r + 1, 0)
    for (let start = pos; start + run + rest <= n; start++) {
      if (!emptyOk(pos, start))
        break
      let fits = true
      for (let i = start; i < start + run; i++) {
        if (known[i] === 0) {
          fits = false
          break
        }
      }
      if (!fits)
        continue
      const end = start + run
      if (end < n && known[end] === 1)
        continue
      const cells = [...filled]
      for (let i = start; i < end; i++)
        cells.push(i)
      place(end + 1, k + 1, cells)
    }
  }
  place(0, 0, [])
  if (!found)
    return null
  return known.map((value, i) => {
    if (value !== -1)
      return value
    if (canBeFilled[i] && !canBeEmpty[i])
      return 1
    if (canBeEmpty[i] && !canBeFilled[i])
      return 0
    return -1
  })
}

/** Solves a puzzle by logic only; returns the cells found (-1 where it is stuck). */
export function solveByLogic(rows: readonly (readonly number[])[], cols: readonly (readonly number[])[]): Known[] {
  const size = rows.length
  const grid: Known[] = Array.from<Known>({ length: size * size }).fill(-1)
  let changed = true
  while (changed) {
    changed = false
    for (let i = 0; i < size * 2; i++) {
      const isRow = i < size
      const index = isRow
        ? i
        : i - size
      const known = isRow
        ? rowOf(grid, size, index)
        : colOf(grid, size, index)
      const next = solveLine(isRow ? rows[index] : cols[index], known)
      if (!next)
        return grid
      next.forEach((value, j) => {
        const cell = isRow
          ? index * size + j
          : j * size + index
        if (grid[cell] !== value) {
          grid[cell] = value
          changed = true
        }
      })
    }
  }
  return grid
}

/** Whether logic alone solves the puzzle. */
export function isLogicSolvable(puzzle: PicrossPuzzle): boolean {
  const grid = solveByLogic(puzzle.rows, puzzle.cols)
  return grid.every((value, i) => value === (puzzle.solution[i] ? 1 : 0))
}

/** A random picture of a size: filled cells, with no empty line. */
function randomPicture(size: number, random: () => number, density: number): boolean[] {
  const cells = Array.from({ length: size * size }, () => random() < density)
  // No empty row or column: they make dull puzzles.
  for (let i = 0; i < size; i++) {
    if (!rowOf(cells, size, i).some(Boolean))
      cells[i * size + Math.floor(random() * size)] = true
    if (!colOf(cells, size, i).some(Boolean))
      cells[Math.floor(random() * size) * size + i] = true
  }
  return cells
}

/**
 * Generates the puzzle of a level for a seed: the same seed always gives the
 * same puzzle. Pictures that logic alone cannot solve are rejected; after a
 * number of tries the last picture is kept (it is still solvable, only a
 * guess may be needed).
 */
export function generatePicross(level: PcGameLevel, seed: number): PicrossPuzzle {
  const size = PICROSS_SIZES[level]
  let puzzle = puzzleFromSolution(size, [])
  for (let attempt = 0; attempt < 40; attempt++) {
    const random = seededRandom(hashSeed(seed, attempt))
    puzzle = puzzleFromSolution(size, randomPicture(size, random, 0.6 + (attempt % 4) * 0.03))
    if (isLogicSolvable(puzzle))
      return puzzle
  }
  return puzzle
}
