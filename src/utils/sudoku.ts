import type { PcGameLevel } from '~/data/pc/games'
import { seededRandom, shuffled } from '~/utils/seededRandom'

/**
 * Rules of the Sudoku: fill a 9×9 grid so every row, column and 3×3 box holds
 * the digits 1 to 9 once. Puzzles are made from a full grid by taking digits
 * away while the solution stays unique, so they are always solvable and never
 * need a guess to be certain of an answer.
 */

/** Digits left in the grid at the start of each level (the fewer, the harder). */
export const SUDOKU_GIVENS: Record<PcGameLevel, number> = { 1: 40, 2: 32, 3: 26 }

/** Cell values: 0 is empty. */
export type SudokuGrid = readonly number[]

const SIZE = 9
const CELLS = 81

/** Cells that share a row, column or box with a cell (not the cell itself). */
export const PEERS: readonly (readonly number[])[] = Array.from({ length: CELLS }, (_, i) => {
  const r = Math.floor(i / SIZE)
  const c = i % SIZE
  const peers: number[] = []
  for (let j = 0; j < CELLS; j++) {
    if (j === i)
      continue
    const jr = Math.floor(j / SIZE)
    const jc = j % SIZE
    if (jr === r || jc === c || (Math.floor(jr / 3) === Math.floor(r / 3) && Math.floor(jc / 3) === Math.floor(c / 3)))
      peers.push(j)
  }
  return peers
})

/** Cells whose digit clashes with another digit of a peer. */
export function conflicts(grid: SudokuGrid): Set<number> {
  const bad = new Set<number>()
  for (let i = 0; i < CELLS; i++) {
    if (!grid[i])
      continue
    for (const p of PEERS[i]) {
      if (grid[p] === grid[i]) {
        bad.add(i)
        bad.add(p)
      }
    }
  }
  return bad
}

/** Whether the grid is full and has no clash. */
export function isComplete(grid: SudokuGrid): boolean {
  return grid.every(v => v > 0) && conflicts(grid).size === 0
}

/** Digits that can go in a cell given its peers. */
export function candidates(grid: SudokuGrid, cell: number): number[] {
  const used = new Set(PEERS[cell].map(p => grid[p]))
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => !used.has(d))
}

/**
 * Number of solutions of a grid, counted up to `limit`. Always fills the
 * cell with the fewest candidates first.
 */
export function countSolutions(grid: SudokuGrid, limit = 2): number {
  const work = [...grid]
  let count = 0
  const solve = () => {
    if (count >= limit)
      return
    let best = -1
    let options: number[] = []
    for (let i = 0; i < CELLS; i++) {
      if (work[i])
        continue
      const c = candidates(work, i)
      if (best === -1 || c.length < options.length) {
        best = i
        options = c
        if (!c.length)
          return
      }
    }
    if (best === -1) {
      count++
      return
    }
    for (const d of options) {
      work[best] = d
      solve()
      if (count >= limit)
        break
    }
    work[best] = 0
  }
  solve()
  return count
}

/** A full valid grid, from a seed. */
export function fullGrid(random: () => number): number[] {
  const grid = Array.from<number>({ length: CELLS }).fill(0)
  const fill = (): boolean => {
    let best = -1
    let options: number[] = []
    for (let i = 0; i < CELLS; i++) {
      if (grid[i])
        continue
      const c = candidates(grid, i)
      if (best === -1 || c.length < options.length) {
        best = i
        options = c
      }
    }
    if (best === -1)
      return true
    for (const d of shuffled(random, options)) {
      grid[best] = d
      if (fill())
        return true
    }
    grid[best] = 0
    return false
  }
  fill()
  return grid
}

export interface SudokuPuzzle {
  /** Digits given at the start; 0 where the player fills in. */
  readonly puzzle: SudokuGrid
  readonly solution: SudokuGrid
}

/**
 * The puzzle of a level for a seed: the same seed gives the same puzzle.
 * Digits are taken away in random order, kept when the solution would stop
 * being unique, until the level's number of digits is left.
 */
export function generateSudoku(level: PcGameLevel, seed: number): SudokuPuzzle {
  const random = seededRandom(seed)
  const solution = fullGrid(random)
  const puzzle = [...solution]
  let left = CELLS
  for (const cell of shuffled(random, Array.from({ length: CELLS }, (_, i) => i))) {
    if (left <= SUDOKU_GIVENS[level])
      break
    const digit = puzzle[cell]
    puzzle[cell] = 0
    if (countSolutions(puzzle) === 1)
      left--
    else
      puzzle[cell] = digit
  }
  return { puzzle, solution }
}
