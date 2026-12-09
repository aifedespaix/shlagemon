import type { Dir, SokobanRoom, SokobanState } from './sokoban'
import { describe, expect, it } from 'vitest'
import { PC_GAME_LEVELS } from '~/data/pc/games'
import { generateSokoban, isSolved, move, SOKOBAN_LEVELS, step } from './sokoban'

/** A 5×1 corridor, with a wall at the far end if asked. */
function corridor(walls: number[] = []): SokobanRoom {
  const w = Array.from<boolean>({ length: 5 }).fill(false)
  walls.forEach(i => (w[i] = true))
  return {
    width: 5,
    height: 1,
    walls: w,
    goals: [4],
  }
}

describe('sokoban rules', () => {
  it('walks into free cells and stops at walls and edges', () => {
    const room = corridor([3])
    expect(move(room, { player: 1, crates: [] }, 1)).toEqual({ player: 2, crates: [] })
    expect(move(room, { player: 2, crates: [] }, 1)).toBeNull()
    expect(move(room, { player: 0, crates: [] }, 3)).toBeNull()
    expect(move(room, { player: 0, crates: [] }, 0)).toBeNull()
  })

  it('pushes a crate one cell', () => {
    const room = corridor()
    expect(move(room, {
      player: 0,
      crates: [1],
    }, 1)).toEqual({
      player: 1,
      crates: [2],
    })
  })

  it('cannot push a crate into a wall, another crate or the edge', () => {
    expect(move(corridor([2]), {
      player: 0,
      crates: [1],
    }, 1)).toBeNull()
    expect(move(corridor(), {
      player: 0,
      crates: [1, 2],
    }, 1)).toBeNull()
    expect(move(corridor(), {
      player: 3,
      crates: [4],
    }, 1)).toBeNull()
  })

  it('never pulls', () => {
    const room = corridor()
    expect(move(room, {
      player: 2,
      crates: [1],
    }, 3)).toEqual({
      player: 1,
      crates: [0],
    })
    expect(move(room, {
      player: 2,
      crates: [1],
    }, 1)).toEqual({
      player: 3,
      crates: [1],
    })
  })

  it('is solved when every crate is on a goal', () => {
    const room = corridor()
    expect(isSolved(room, {
      player: 0,
      crates: [4],
    })).toBe(true)
    expect(isSolved(room, {
      player: 0,
      crates: [3],
    })).toBe(false)
  })

  it('finds neighbouring cells', () => {
    expect(step({ width: 3, height: 3 }, 4, 0)).toBe(1)
    expect(step({ width: 3, height: 3 }, 0, 3)).toBe(-1)
    expect(step({ width: 3, height: 3 }, 8, 2)).toBe(-1)
  })
})

describe('sokoban puzzles', () => {
  it('generates the same puzzle for the same seed', () => {
    for (const level of PC_GAME_LEVELS)
      expect(generateSokoban(level, 3)).toEqual(generateSokoban(level, 3))
  })

  it.each(PC_GAME_LEVELS)('level %i puzzles are solved by their own solution', (level) => {
    const config = SOKOBAN_LEVELS[level]
    for (let seed = 1; seed <= 25; seed++) {
      const puzzle = generateSokoban(level, seed * 13)
      expect(puzzle.room.goals).toHaveLength(config.crates)
      expect(puzzle.start.crates).toHaveLength(config.crates)
      expect(isSolved(puzzle.room, puzzle.start)).toBe(false)
      let state: SokobanState | null = puzzle.start
      for (const dir of puzzle.solution as readonly Dir[]) {
        state = move(puzzle.room, state!, dir)
        expect(state).not.toBeNull()
      }
      expect(isSolved(puzzle.room, state!)).toBe(true)
    }
  })
})
