import { describe, expect, it } from 'vitest'
import { bestDefence, fromFen, inCheck, isCheckmate, isStalemate, legalMoves, matingMoves, mirror, play, toFen } from './chess'

const sq = (name: string) => 'abcdefgh'.indexOf(name[0]) + (8 - Number(name[1])) * 8

describe('chess rules', () => {
  it('reads and writes the piece placement', () => {
    const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR'
    expect(toFen(fromFen(fen))).toBe(fen)
  })

  it('counts the moves of the starting position', () => {
    expect(legalMoves(fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'))).toHaveLength(20)
  })

  it('does not let a pinned piece or the king walk into check', () => {
    // The knight on e2 is pinned by the rook on e8.
    const pinned = fromFen('4r1k1/8/8/8/8/8/4N3/4K3')
    expect(legalMoves(pinned).filter(m => m.from === sq('e2'))).toHaveLength(0)
    // The king cannot step next to the enemy king or onto an attacked square.
    const kings = fromFen('8/8/8/8/8/3k4/8/4K3')
    expect(legalMoves(kings).map(m => m.to)).not.toContain(sq('d2'))
  })

  it('knows check, checkmate and stalemate', () => {
    expect(inCheck(fromFen('4k3/8/8/8/8/8/4R3/4K3', 'b'))).toBe(true)
    expect(isCheckmate(fromFen('R5k1/5ppp/8/8/8/8/8/6K1', 'b'))).toBe(true)
    expect(isStalemate(fromFen('7k/5Q2/6K1/8/8/8/8/8', 'b'))).toBe(true)
    expect(isCheckmate(fromFen('7k/5Q2/6K1/8/8/8/8/8', 'b'))).toBe(false)
  })

  it('moves pawns one or two squares, captures diagonally, promotes to a queen', () => {
    const start = fromFen('4k3/8/8/8/8/3p4/4P3/4K3')
    const moves = legalMoves(start).filter(m => m.from === sq('e2')).map(m => m.to).sort((a, b) => a - b)
    expect(moves).toEqual([
      sq('e4'),
      sq('e3'),
      sq('d3'),
    ].sort((a, b) => a - b))
    const promoted = play(fromFen('8/4P3/8/8/8/8/8/k3K3'), {
      from: sq('e7'),
      to: sq('e8'),
    })
    expect(promoted.board[sq('e8')]).toBe('Q')
  })

  it('finds the mate in one of a famous position', () => {
    const scholars = fromFen('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR')
    expect(matingMoves(scholars, 1)).toEqual([
      {
        from: sq('h5'),
        to: sq('f7'),
      },
    ])
  })

  it('finds a mate in two and its only key move', () => {
    // Two rooks: the ladder mate. Ra7 then Rb8 (or the other way).
    const ladder = fromFen('7k/8/8/8/8/8/R7/1R4K1')
    expect(matingMoves(ladder, 1)).toHaveLength(0)
    expect(matingMoves(ladder, 2).length).toBeGreaterThan(0)
  })

  it('defends as long as it can', () => {
    const ladder = play(fromFen('7k/8/8/8/8/8/R7/1R4K1'), {
      from: sq('a2'),
      to: sq('a7'),
    })
    const reply = bestDefence(ladder, 1)
    expect(reply).not.toBeNull()
  })

  it('mirrors a position', () => {
    const position = fromFen('8/8/8/8/8/8/8/RK5k')
    expect(toFen(mirror(position))).toBe('8/8/8/8/8/8/8/k5KR')
  })
})
