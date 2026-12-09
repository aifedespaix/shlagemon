import { describe, expect, it } from 'vitest'
import { barNames } from '~/data/bar/bars'
import { boxesFor, PC_GAME_LEVELS, pcGames, villageGames, villageOf } from './games'

describe('pc games catalogue', () => {
  it('gives every village one or two games, none twice', () => {
    const all = Object.values(villageGames).flat()
    expect(new Set(all).size).toBe(all.length)
    for (const v of Object.keys(barNames))
      expect(villageGames[v as keyof typeof villageGames].length).toBeLessThanOrEqual(2)
  })

  it('places every game in a village', () => {
    for (const id of Object.keys(pcGames))
      expect(villageOf(id as keyof typeof pcGames)).toBeDefined()
  })

  it('pays more boxes at a higher level, at least 1, 2, 3', () => {
    for (const id of Object.keys(pcGames) as (keyof typeof pcGames)[]) {
      const boxes = PC_GAME_LEVELS.map(level => boxesFor(id, level))
      expect(boxes[0]).toBeGreaterThanOrEqual(1)
      expect(boxes[1]).toBeGreaterThanOrEqual(2)
      expect(boxes[2]).toBeGreaterThanOrEqual(3)
      expect([...boxes].sort((a, b) => a - b)).toEqual(boxes)
    }
  })
})
