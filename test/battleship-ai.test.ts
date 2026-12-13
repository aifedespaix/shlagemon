import { describe, expect, it } from 'vitest'
import {
  BOARD_SIZE,
  cellPos,
  createBattleshipAI,
  FLEET_LENGTHS,
  randomFleet,
  shipCells,
} from '../src/utils/battleship'

function seeded(seed = 7) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

describe('battleship ai', () => {
  it('targets an adjacent cell after a hit', () => {
    const ai = createBattleshipAI(seeded(), FLEET_LENGTHS, 0)
    const hit = 24
    ai.record(hit, 'hit')
    const next = cellPos(ai.nextMove())
    const from = cellPos(hit)
    expect(Math.abs(next.row - from.row) + Math.abs(next.col - from.col)).toBe(1)
  })

  it('follows the axis once two hits are aligned', () => {
    const ai = createBattleshipAI(seeded(), FLEET_LENGTHS, 0)
    ai.record(24, 'hit')
    ai.record(25, 'hit')
    const next = cellPos(ai.nextMove())
    expect(next.row).toBe(cellPos(24).row)
  })

  it('never shoots the same cell twice and clears any fleet', () => {
    const rng = seeded(11)
    const ships = randomFleet(FLEET_LENGTHS, rng)
    const occupied = new Set(ships.flatMap(shipCells))
    const ai = createBattleshipAI(rng)
    const fired = new Set<number>()
    let hits = 0
    while (hits < occupied.size) {
      const idx = ai.nextMove()
      expect(fired.has(idx)).toBe(false)
      fired.add(idx)
      const hit = occupied.has(idx)
      if (hit)
        hits++
      const ship = ships.find(s => shipCells(s).includes(idx))
      const sunk = ship && shipCells(ship).every(c => fired.has(c))
      ai.record(idx, sunk
        ? 'sunk'
        : hit ? 'hit' : 'miss', sunk
        ? shipCells(ship!)
        : undefined)
    }
    expect(fired.size).toBeLessThan(BOARD_SIZE * BOARD_SIZE)
  })
})
