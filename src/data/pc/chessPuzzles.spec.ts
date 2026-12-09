import { describe, expect, it } from 'vitest'
import { PC_GAME_LEVELS } from '~/data/pc/games'
import { fromFen, inCheck, legalMoves, mateDistance, matingMoves, mirror } from '~/utils/chess'
import { CHESS_PUZZLES, pickChessPuzzle } from './chessPuzzles'

describe('chess puzzles', () => {
  it.each(PC_GAME_LEVELS)('every mate in %i has one key move, no shorter mate, and is legal', (level) => {
    expect(CHESS_PUZZLES[level].length).toBeGreaterThanOrEqual(12)
    expect(new Set(CHESS_PUZZLES[level]).size).toBe(CHESS_PUZZLES[level].length)
    for (const fen of CHESS_PUZZLES[level]) {
      const position = fromFen(fen)
      // One white king, one black king, white to move, black not in check.
      expect(position.board.filter(p => p === 'K')).toHaveLength(1)
      expect(position.board.filter(p => p === 'k')).toHaveLength(1)
      expect(inCheck({ ...position, turn: 'b' }, 'b')).toBe(false)
      expect(legalMoves(position).length).toBeGreaterThan(0)
      expect(matingMoves(position, level)).toHaveLength(1)
      if (level > 1)
        expect(mateDistance(position, level - 1)).toBeNull()
      // The mirror image is the same problem.
      expect(matingMoves(mirror(position), level)).toHaveLength(1)
    }
  }, 120_000)

  it('picks a problem of the level', () => {
    for (const level of PC_GAME_LEVELS) {
      const position = pickChessPuzzle(level)
      expect(matingMoves(position, level).length).toBeGreaterThan(0)
    }
  }, 30_000)
})
