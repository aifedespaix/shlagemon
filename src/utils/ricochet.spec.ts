import type { RicochetBoard } from './ricochet'
import { describe, expect, it } from 'vitest'
import { PC_GAME_LEVELS } from '~/data/pc/games'
import { generatePuzzle, isSolved, moveRobot, RICOCHET_LEVELS, slide, solve } from './ricochet'

/** An empty 5×5 board with walls given by the test. */
function board(over: Partial<RicochetBoard> = {}): RicochetBoard {
  return {
    size: 5,
    east: Array.from<boolean>({ length: 25 }).fill(false),
    south: Array.from<boolean>({ length: 25 }).fill(false),
    target: 24,
    ...over,
  }
}

describe('ricochet robots rules', () => {
  it('slides until the edge of the board', () => {
    expect(slide(board(), [0], 0, 1)).toBe(4)
    expect(slide(board(), [0], 0, 2)).toBe(20)
    expect(slide(board(), [12], 0, 3)).toBe(10)
    expect(slide(board(), [12], 0, 0)).toBe(2)
  })

  it('stops before a wall, on either side of it', () => {
    const east = Array.from<boolean>({ length: 25 }).fill(false)
    east[2] = true // wall between cells 2 and 3
    const b = board({ east })
    expect(slide(b, [0], 0, 1)).toBe(2)
    expect(slide(b, [4], 0, 3)).toBe(3)
    const south = Array.from<boolean>({ length: 25 }).fill(false)
    south[7] = true // wall between cells 7 and 12
    const c = board({ south })
    expect(slide(c, [2], 0, 2)).toBe(7)
    expect(slide(c, [22], 0, 0)).toBe(12)
  })

  it('stops before another robot, and does not move when blocked', () => {
    expect(slide(board(), [0, 3], 0, 1)).toBe(2)
    expect(slide(board(), [0, 1], 0, 1)).toBe(0)
    expect(moveRobot(board(), [0, 1], 0, 1)).toEqual([0, 1])
  })

  it('is solved when the first robot is on the target', () => {
    expect(isSolved(board(), [24, 0])).toBe(true)
    expect(isSolved(board(), [0, 24])).toBe(false)
  })

  it('finds the shortest solution', () => {
    // Right then down: two moves from the corner.
    const moves = solve(board(), [0])!
    expect(moves).toHaveLength(2)
    let robots = [0]
    for (const m of moves)
      robots = moveRobot(board(), robots, m.robot, m.dir)
    expect(isSolved(board(), robots)).toBe(true)
  })
})

describe('ricochet robots puzzles', () => {
  it('generates the same puzzle for the same seed', () => {
    for (const level of PC_GAME_LEVELS)
      expect(generatePuzzle(level, 42)).toEqual(generatePuzzle(level, 42))
  })

  it('gives different puzzles for different seeds', () => {
    expect(generatePuzzle(2, 1)).not.toEqual(generatePuzzle(2, 2))
  })

  it.each(PC_GAME_LEVELS)('level %i puzzles are solvable in exactly their best score', (level) => {
    const config = RICOCHET_LEVELS[level]
    for (let seed = 1; seed <= 6; seed++) {
      const puzzle = generatePuzzle(level, seed * 977)
      expect(puzzle.board.size).toBe(config.size)
      expect(puzzle.robots).toHaveLength(config.robots)
      expect(new Set(puzzle.robots).size).toBe(config.robots)
      expect(puzzle.optimal).toBeGreaterThanOrEqual(config.min)
      expect(puzzle.optimal).toBeLessThanOrEqual(config.max)
      expect(puzzle.par).toBe(puzzle.optimal + config.slack)
      expect(isSolved(puzzle.board, puzzle.robots)).toBe(false)
      const moves = solve(puzzle.board, puzzle.robots)!
      expect(moves).toHaveLength(puzzle.optimal)
      let robots = [...puzzle.robots]
      for (const m of moves)
        robots = moveRobot(puzzle.board, robots, m.robot, m.dir)
      expect(isSolved(puzzle.board, robots)).toBe(true)
    }
  }, 30_000)
})
