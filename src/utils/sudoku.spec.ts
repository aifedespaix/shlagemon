import { describe, expect, it } from 'vitest'
import { PC_GAME_LEVELS } from '~/data/pc/games'
import { seededRandom } from '~/utils/seededRandom'
import { candidates, conflicts, countSolutions, fullGrid, generateSudoku, isComplete, SUDOKU_GIVENS } from './sudoku'

describe('sudoku rules', () => {
  it('builds a full valid grid', () => {
    const grid = fullGrid(seededRandom(1))
    expect(grid).toHaveLength(81)
    expect(isComplete(grid)).toBe(true)
    for (let r = 0; r < 9; r++)
      expect(new Set(grid.slice(r * 9, r * 9 + 9)).size).toBe(9)
  })

  it('finds clashes in rows, columns and boxes', () => {
    const grid = Array.from<number>({ length: 81 }).fill(0)
    grid[0] = 5
    grid[8] = 5 // same row
    grid[72] = 5 // same column
    grid[10] = 5 // same box
    grid[40] = 5 // alone
    expect([
      ...conflicts(grid),
    ].sort((a, b) => a - b)).toEqual([0, 8, 10, 72])
  })

  it('is not complete with an empty cell or a clash', () => {
    const grid = fullGrid(seededRandom(2))
    expect(isComplete(grid.map((v, i) => (i === 0
      ? 0
      : v)))).toBe(false)
    expect(isComplete(grid.map((v, i) => (i === 0
      ? grid[1]
      : v)))).toBe(false)
  })

  it('lists the digits a cell can take', () => {
    const grid = fullGrid(seededRandom(3))
    expect(candidates(grid.map((v, i) => (i === 0
      ? 0
      : v)), 0)).toEqual([grid[0]])
  })

  it('counts solutions up to a limit', () => {
    const grid = fullGrid(seededRandom(4))
    expect(countSolutions(grid)).toBe(1)
    expect(countSolutions(Array.from<number>({ length: 81 }).fill(0), 2)).toBe(2)
  })
})

describe('sudoku puzzles', () => {
  it('generates the same puzzle for the same seed', () => {
    expect(generateSudoku(2, 9)).toEqual(generateSudoku(2, 9))
  })

  it.each(PC_GAME_LEVELS)('level %i puzzles have a unique solution and the right digits left', (level) => {
    for (let seed = 1; seed <= 3; seed++) {
      const { puzzle, solution } = generateSudoku(level, seed * 101)
      expect(isComplete(solution)).toBe(true)
      expect(puzzle.every((v, i) => v === 0 || v === solution[i])).toBe(true)
      expect(puzzle.filter(Boolean).length).toBeLessThanOrEqual(SUDOKU_GIVENS[level] + 4)
      expect(countSolutions(puzzle)).toBe(1)
    }
  }, 30_000)
})
