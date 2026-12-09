import type { PicrossMark } from './picross'
import { describe, expect, it } from 'vitest'
import { PC_GAME_LEVELS } from '~/data/pc/games'
import { cluesOf, generatePicross, isLogicSolvable, isSolved, lineDone, PICROSS_SIZES, puzzleFromSolution, solveByLogic, solveLine } from './picross'

const T = true
const F = false

describe('picross rules', () => {
  it('reads the runs of a line', () => {
    expect(cluesOf([T, T, F, T, F])).toEqual([2, 1])
    expect(cluesOf([F, F, F])).toEqual([0])
    expect(cluesOf([T, T, T])).toEqual([3])
    expect(cluesOf([F, T, F, T, T])).toEqual([1, 2])
  })

  it('builds the clues of a picture', () => {
    const puzzle = puzzleFromSolution(3, [T, F, T, F, T, F, T, T, T])
    expect(puzzle.rows).toEqual([
      [1, 1],
      [1],
      [3],
    ])
    expect(puzzle.cols).toEqual([
      [1, 1],
      [2],
      [1, 1],
    ])
  })

  it('accepts any grid that shows the clues, not only the drawn picture', () => {
    // Two pictures with the same clues (a 2×2 diagonal either way).
    const puzzle = puzzleFromSolution(2, [T, F, F, T])
    const other: PicrossMark[] = [0, 1, 1, 0]
    expect(isSolved(puzzle, other)).toBe(true)
    expect(isSolved(puzzle, [1, 0, 0, 1])).toBe(true)
    expect(isSolved(puzzle, [1, 1, 0, 1])).toBe(false)
    expect(isSolved(puzzle, [0, 0, 0, 0])).toBe(false)
  })

  it('ignores crosses when checking', () => {
    const puzzle = puzzleFromSolution(2, [T, F, F, T])
    expect(isSolved(puzzle, [1, 2, 2, 1])).toBe(true)
  })

  it('tells when a line shows its clues', () => {
    expect(lineDone([2, 1], [1, 1, 2, 1, 2])).toBe(true)
    expect(lineDone([2, 1], [1, 0, 0, 1, 0])).toBe(false)
  })

  it('solves lines by overlap', () => {
    expect(solveLine([4], [-1, -1, -1, -1, -1])).toEqual([-1, 1, 1, 1, -1])
    expect(solveLine([5], [-1, -1, -1, -1, -1])).toEqual([1, 1, 1, 1, 1])
    expect(solveLine([0], [-1, -1, -1])).toEqual([0, 0, 0])
    expect(solveLine([1, 1], [-1, -1, -1])).toEqual([1, 0, 1])
    expect(solveLine([3], [0, -1, -1, -1, -1])).toEqual([0, -1, 1, 1, -1])
  })

  it('reports a line that cannot be placed', () => {
    expect(solveLine([3], [1, 0, -1, -1])).toBeNull()
  })

  it('solves a small picture by logic', () => {
    const puzzle = puzzleFromSolution(3, [T, F, T, F, T, F, T, T, T])
    expect(solveByLogic(puzzle.rows, puzzle.cols).map(v => v === 1)).toEqual(puzzle.solution)
  })
})

describe('picross puzzles', () => {
  it('generates the same puzzle for the same seed', () => {
    for (const level of PC_GAME_LEVELS)
      expect(generatePicross(level, 7)).toEqual(generatePicross(level, 7))
  })

  it('gives different puzzles for different seeds', () => {
    expect(generatePicross(2, 1).solution).not.toEqual(generatePicross(2, 2).solution)
  })

  it.each(PC_GAME_LEVELS)('level %i puzzles are solved by their own picture, and by logic', (level) => {
    for (let seed = 1; seed <= 8; seed++) {
      const puzzle = generatePicross(level, seed * 31)
      expect(puzzle.size).toBe(PICROSS_SIZES[level])
      expect(puzzle.solution).toHaveLength(puzzle.size ** 2)
      expect(isSolved(puzzle, puzzle.solution.map(v => (v ? 1 : 0)))).toBe(true)
      expect(isLogicSolvable(puzzle)).toBe(true)
    }
  }, 30_000)
})
