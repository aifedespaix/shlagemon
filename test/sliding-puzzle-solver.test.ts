import { describe, expect, it } from 'vitest'
import { solveSlidingPuzzle } from '../src/utils/slidingPuzzleSolver'

function scramble(n: number, steps: number): number[] {
  const tiles = Array.from({ length: n * n }, (_, i) => i)
  let empty = n * n - 1
  for (let i = 0; i < steps; i++) {
    const r = Math.floor(empty / n)
    const c = empty % n
    const around = [
      r > 0
        ? empty - n
        : -1,
      r < n - 1
        ? empty + n
        : -1,
      c > 0
        ? empty - 1
        : -1,
      c < n - 1
        ? empty + 1
        : -1,
    ]
      .filter(x => x >= 0)
    const idx = around[Math.floor(Math.random() * around.length)]
    ;[tiles[empty], tiles[idx]] = [tiles[idx], tiles[empty]]
    empty = idx
  }
  return tiles
}

function play(start: number[], n: number, path: number[]) {
  const tiles = start.slice()
  for (const idx of path) {
    const empty = tiles.indexOf(n * n - 1)
    expect(Math.abs(empty - idx) === n || (Math.abs(empty - idx) === 1 && Math.floor(empty / n) === Math.floor(idx / n))).toBe(true)
    ;[tiles[empty], tiles[idx]] = [tiles[idx], tiles[empty]]
  }
  return tiles
}

describe('solveSlidingPuzzle', () => {
  it('range aussi un 4×4 très mélangé sans passer par la recherche du plus court chemin', () => {
    const solved = Array.from({ length: 16 }, (_, i) => i)
    for (let game = 0; game < 30; game++) {
      const start = scramble(4, 2000)
      expect(play(start, 4, solveSlidingPuzzle(start, 4, 0))).toEqual(solved)
    }
  }, 60_000)
})
