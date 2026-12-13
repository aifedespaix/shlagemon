import { describe, expect, it } from 'vitest'
import {
  allSunk,
  anchorFor,
  BOARD_SIZE,
  canPlace,
  cellName,
  FLEET_LENGTHS,
  randomFleet,
  resolveShot,
  shipCells,
} from '../src/utils/battleship'

describe('battleship logic', () => {
  it('names cells like a chessboard', () => {
    expect(cellName(0)).toBe('A1')
    expect(cellName(BOARD_SIZE * 2 + 3)).toBe('D3')
  })

  it('places a random fleet without overlap or overflow', () => {
    for (let i = 0; i < 50; i++) {
      const ships = randomFleet()
      const cells = ships.flatMap(shipCells)
      expect(new Set(cells).size).toBe(FLEET_LENGTHS.reduce((a, b) => a + b, 0))
      expect(cells.every(c => c >= 0 && c < BOARD_SIZE * BOARD_SIZE)).toBe(true)
    }
  })

  it('shifts a ship near the border instead of refusing it', () => {
    const { row, col } = anchorFor(BOARD_SIZE - 1, 4, false)
    expect(col).toBe(BOARD_SIZE - 4)
    expect(row).toBe(0)
  })

  it('refuses overlapping placements', () => {
    const a = {
      id: 0,
      length: 3,
      row: 0,
      col: 0,
      vertical: false,
    }
    expect(canPlace([a], {
      length: 2,
      row: 0,
      col: 2,
      vertical: true,
    })).toBe(false)
    expect(canPlace([a], {
      length: 2,
      row: 1,
      col: 2,
      vertical: true,
    })).toBe(true)
    expect(canPlace([a], {
      length: 3,
      row: 0,
      col: 0,
      vertical: true,
    }, 0)).toBe(true)
  })

  it('resolves miss, hit and sunk', () => {
    const ship = {
      id: 0,
      length: 2,
      row: 0,
      col: 0,
      vertical: false,
    }
    const shots = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, () => 'none' as const) as ('none' | 'miss' | 'hit')[]
    expect(resolveShot([ship], shots, 10).result).toBe('miss')
    expect(resolveShot([ship], shots, 0).result).toBe('hit')
    shots[0] = 'hit'
    expect(resolveShot([ship], shots, 1).result).toBe('sunk')
    shots[1] = 'hit'
    expect(allSunk([ship], shots)).toBe(true)
  })
})
