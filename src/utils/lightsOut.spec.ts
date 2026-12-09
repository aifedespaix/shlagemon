import { describe, expect, it } from 'vitest'
import { PC_GAME_LEVELS } from '~/data/pc/games'
import { generateLights, isDark, LIGHTS_LEVELS, press } from './lightsOut'

const off = (n: number) => Array.from<boolean>({ length: n * n }).fill(false)

describe('lights out rules', () => {
  it('flips the cell and its neighbours', () => {
    const next = press(off(3), 3, 4)
    expect(next).toEqual([
      false,
      true,
      false,
      true,
      true,
      true,
      false,
      true,
      false,
    ])
  })

  it('does not wrap around the edges', () => {
    expect(press(off(3), 3, 0)).toEqual([
      true,
      true,
      false,
      true,
      false,
      false,
      false,
      false,
      false,
    ])
    expect(press(off(3), 3, 8)).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
      false,
      true,
      true,
    ])
  })

  it('is undone by pressing twice', () => {
    const start = press(off(4), 4, 5)
    expect(press(press(start, 4, 9), 4, 9)).toEqual(start)
  })

  it('knows when every light is off', () => {
    expect(isDark(off(4))).toBe(true)
    expect(isDark(press(off(4), 4, 0))).toBe(false)
  })
})

describe('lights out puzzles', () => {
  it('generates the same puzzle for the same seed', () => {
    for (const level of PC_GAME_LEVELS)
      expect(generateLights(level, 5)).toEqual(generateLights(level, 5))
  })

  it.each(PC_GAME_LEVELS)('level %i puzzles are lit and solved by their solution', (level) => {
    for (let seed = 1; seed <= 30; seed++) {
      const puzzle = generateLights(level, seed)
      expect(puzzle.size).toBe(LIGHTS_LEVELS[level].size)
      expect(isDark(puzzle.lights)).toBe(false)
      expect(puzzle.solution.length).toBeLessThanOrEqual(LIGHTS_LEVELS[level].presses)
      let lights = [...puzzle.lights]
      for (const cell of puzzle.solution)
        lights = press(lights, puzzle.size, cell)
      expect(isDark(lights)).toBe(true)
    }
  })
})
