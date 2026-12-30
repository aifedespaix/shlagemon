import { describe, expect, it } from 'vitest'
import { chord, createBoard, minesLeft, neighbours, play, reveal, toggleFlag } from './minesweeper'

/** Deterministic randomness. */
function seeded(seed = 1) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

describe('minesweeper', () => {
  it('finds the neighbours of corners and inner cells', () => {
    const board = createBoard('easy')
    expect(neighbours(board, 0).sort((a, b) => a - b)).toEqual([1, 9, 10])
    expect(neighbours(board, 10)).toHaveLength(8)
  })

  it('never puts a pat on the first cell or around it', () => {
    for (let seed = 1; seed < 30; seed++) {
      const board = createBoard('hard')
      reveal(board, 40, seeded(seed))
      expect(board.cells.filter(c => c.mine)).toHaveLength(40)
      for (const n of [
        40,
        ...neighbours(board, 40),
      ])
        expect(board.cells[n].mine).toBe(false)
      expect(board.status === 'playing' || board.status === 'won').toBe(true)
    }
  })

  it('opens the empty area around a cell with no pat', () => {
    const board = createBoard('easy')
    reveal(board, 0, seeded(3))
    expect(board.cells.filter(c => c.open).length).toBeGreaterThan(1)
  })

  it('loses on a pat and wins once every safe cell is open', () => {
    const lost = createBoard('easy')
    reveal(lost, 0, seeded(5))
    const mine = lost.cells.findIndex(c => c.mine)
    reveal(lost, mine)
    expect(lost.status).toBe('lost')
    expect(lost.exploded).toBe(mine)

    const won = createBoard('easy')
    reveal(won, 0, seeded(5))
    won.cells.forEach((c, i) => {
      if (!c.mine)
        reveal(won, i)
    })
    expect(won.status).toBe('won')
    expect(minesLeft(won)).toBe(0)
  })

  it('flags closed cells only and opens around a satisfied number', () => {
    const board = createBoard('easy')
    reveal(board, 0, seeded(7))
    const number = board.cells.findIndex(c => c.open && c.around > 0)
    expect(toggleFlag(board, number)).toBe(false)
    for (const n of neighbours(board, number)) {
      if (board.cells[n].mine)
        toggleFlag(board, n)
    }
    const closedBefore = board.cells.filter(c => !c.open).length
    chord(board, number)
    expect(board.status).not.toBe('lost')
    expect(board.cells.filter(c => !c.open).length).toBeLessThanOrEqual(closedBefore)
  })

  it('digs on the first gesture, even in flag mode', () => {
    const board = createBoard('easy')
    expect(play(board, 40, 'flag', seeded(2))).toBe('open')
    expect(board.cells[40].open).toBe(true)
  })

  it('flags or digs a closed cell as asked, and a flag protects it', () => {
    const board = createBoard('easy')
    reveal(board, 40, seeded(2))
    const closed = board.cells.findIndex(c => !c.open && !c.mine)
    expect(play(board, closed, 'flag')).toBe('flag')
    expect(play(board, closed, 'open')).toBeNull()
    expect(play(board, closed, 'flag')).toBe('flag')
    expect(play(board, closed, 'open')).toBe('open')
  })
})
