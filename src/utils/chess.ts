/**
 * A small chess rules engine for the "Mat en N coups" puzzles: legal moves,
 * check and mate, and a solver for forced mates. No castling and no en
 * passant (puzzles never need them); a pawn reaching the last rank becomes a
 * queen.
 */

export type Piece = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P' | 'k' | 'q' | 'r' | 'b' | 'n' | 'p'
export type Square = Piece | ''
export type Color = 'w' | 'b'

export interface ChessPosition {
  /** 64 squares, row by row from the top (rank 8) to the bottom (rank 1). */
  readonly board: readonly Square[]
  readonly turn: Color
}

export interface ChessMove {
  readonly from: number
  readonly to: number
}

export function colorOf(piece: Square): Color | null {
  if (!piece)
    return null
  return piece === piece.toUpperCase()
    ? 'w'
    : 'b'
}

const KNIGHT = [
  [1, 2],
  [2, 1],
  [-1, 2],
  [-2, 1],
  [1, -2],
  [2, -1],
  [-1, -2],
  [-2, -1],
]
const KING = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
]
const ROOK = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]
const BISHOP = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
]

const file = (sq: number) => sq % 8
const rank = (sq: number) => Math.floor(sq / 8)

/** Position from a FEN-like piece placement (`4k3/8/...`), white to move by default. */
export function fromFen(fen: string, turn: Color = 'w'): ChessPosition {
  const board: Square[] = []
  for (const ch of fen.split(' ')[0]) {
    if (ch === '/')
      continue
    if (/\d/.test(ch)) {
      for (let i = 0; i < Number(ch); i++)
        board.push('')
    }
    else {
      board.push(ch as Piece)
    }
  }
  return { board, turn }
}

/** Piece placement of a position, as in `fromFen`. */
export function toFen(position: ChessPosition): string {
  const rows: string[] = []
  for (let r = 0; r < 8; r++) {
    let row = ''
    let empty = 0
    for (let f = 0; f < 8; f++) {
      const piece = position.board[r * 8 + f]
      if (!piece) {
        empty++
        continue
      }
      row += (empty || '') + piece
      empty = 0
    }
    rows.push(row + (empty || ''))
  }
  return rows.join('/')
}

/** Whether a square is attacked by the pieces of a colour. */
export function isAttacked(board: readonly Square[], square: number, by: Color): boolean {
  const f = file(square)
  const r = rank(square)
  const mine = (piece: Square, types: string) => piece !== '' && colorOf(piece) === by && types.includes(piece.toUpperCase())
  // Pawns attack diagonally forward: white towards rank 8 (row index down to 0).
  const pawnRow = by === 'w'
    ? r + 1
    : r - 1
  for (const df of [-1, 1]) {
    const pf = f + df
    if (pf >= 0 && pf < 8 && pawnRow >= 0 && pawnRow < 8 && mine(board[pawnRow * 8 + pf], 'P') && board[pawnRow * 8 + pf] === (by === 'w'
      ? 'P'
      : 'p')) {
      return true
    }
  }
  for (const [df, dr] of KNIGHT) {
    const nf = f + df
    const nr = r + dr
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && mine(board[nr * 8 + nf], 'N'))
      return true
  }
  for (const [df, dr] of KING) {
    const nf = f + df
    const nr = r + dr
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && mine(board[nr * 8 + nf], 'K'))
      return true
  }
  const slide = (dirs: number[][], types: string) => {
    for (const [df, dr] of dirs) {
      let nf = f + df
      let nr = r + dr
      while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
        const piece = board[nr * 8 + nf]
        if (piece) {
          if (mine(piece, types))
            return true
          break
        }
        nf += df
        nr += dr
      }
    }
    return false
  }
  return slide(ROOK, 'RQ') || slide(BISHOP, 'BQ')
}

function kingSquare(board: readonly Square[], color: Color): number {
  return board.indexOf(color === 'w'
    ? 'K'
    : 'k')
}

/** Whether the king of a colour is in check. */
export function inCheck(position: ChessPosition, color: Color = position.turn): boolean {
  const king = kingSquare(position.board, color)
  return king !== -1 && isAttacked(position.board, king, color === 'w'
    ? 'b'
    : 'w')
}

/** Moves that follow the movement of the pieces, without caring about check. */
function pseudoMoves(position: ChessPosition): ChessMove[] {
  const { board, turn } = position
  const moves: ChessMove[] = []
  for (let from = 0; from < 64; from++) {
    const piece = board[from]
    if (!piece || colorOf(piece) !== turn)
      continue
    const f = file(from)
    const r = rank(from)
    const type = piece.toUpperCase()
    const add = (nf: number, nr: number, capture: 'yes' | 'no' | 'only') => {
      if (nf < 0 || nf > 7 || nr < 0 || nr > 7)
        return false
      const target = board[nr * 8 + nf]
      if (target && colorOf(target) === turn)
        return false
      if (target && capture === 'no')
        return false
      if (!target && capture === 'only')
        return false
      moves.push({ from, to: nr * 8 + nf })
      return !target
    }
    if (type === 'P') {
      const dir = turn === 'w'
        ? -1
        : 1
      const start = turn === 'w'
        ? 6
        : 1
      if (add(f, r + dir, 'no') && r === start)
        add(f, r + 2 * dir, 'no')
      add(f - 1, r + dir, 'only')
      add(f + 1, r + dir, 'only')
    }
    else if (type === 'N' || type === 'K') {
      for (const [df, dr] of type === 'N'
        ? KNIGHT
        : KING)
        add(f + df, r + dr, 'yes')
    }
    else {
      const dirs = type === 'R'
        ? ROOK
        : type === 'B'
          ? BISHOP
          : [
              ...ROOK,
              ...BISHOP,
            ]
      for (const [df, dr] of dirs) {
        let nf = f + df
        let nr = r + dr
        while (add(nf, nr, 'yes')) {
          nf += df
          nr += dr
        }
      }
    }
  }
  return moves
}

/** The position after a move; a pawn reaching the last rank becomes a queen. */
export function play(position: ChessPosition, move: ChessMove): ChessPosition {
  const board = [...position.board]
  let piece = board[move.from]
  if (piece === 'P' && rank(move.to) === 0)
    piece = 'Q'
  if (piece === 'p' && rank(move.to) === 7)
    piece = 'q'
  board[move.to] = piece
  board[move.from] = ''
  return {
    board,
    turn: position.turn === 'w'
      ? 'b'
      : 'w',
  }
}

/** Moves that do not leave the mover's king in check. */
export function legalMoves(position: ChessPosition): ChessMove[] {
  return pseudoMoves(position).filter(m => !inCheck(play(position, m), position.turn) || kingSquare(position.board, position.turn) === -1)
}

export function isCheckmate(position: ChessPosition): boolean {
  return inCheck(position) && legalMoves(position).length === 0
}

export function isStalemate(position: ChessPosition): boolean {
  return !inCheck(position) && legalMoves(position).length === 0
}

/**
 * White moves that force mate in at most `n` white moves, whatever Black
 * plays. White must be on the move.
 */
export function matingMoves(position: ChessPosition, n: number): ChessMove[] {
  const wins: ChessMove[] = []
  for (const move of legalMoves(position)) {
    const after = play(position, move)
    const replies = legalMoves(after)
    if (!replies.length) {
      if (inCheck(after))
        wins.push(move)
      continue
    }
    if (n > 1 && replies.every(reply => matingMoves(play(after, reply), n - 1).length > 0))
      wins.push(move)
  }
  return wins
}

/** Fewest white moves of a forced mate, up to `max`, or `null`. */
export function mateDistance(position: ChessPosition, max: number): number | null {
  for (let n = 1; n <= max; n++) {
    if (matingMoves(position, n).length)
      return n
  }
  return null
}

/**
 * Black's best defence: the reply that keeps White from mating in `n` moves,
 * or, when none does, the one that delays the mate the most.
 */
export function bestDefence(position: ChessPosition, n: number): ChessMove | null {
  const replies = legalMoves(position)
  if (!replies.length)
    return null
  let best = replies[0]
  let bestScore = -1
  for (const reply of replies) {
    const after = play(position, reply)
    const distance = mateDistance(after, n) ?? n + 1
    if (distance > bestScore) {
      bestScore = distance
      best = reply
    }
  }
  return best
}

/** The position seen in a mirror (files flipped): puzzles gain a second look. */
export function mirror(position: ChessPosition): ChessPosition {
  const board: Square[] = []
  for (let r = 0; r < 8; r++) {
    for (let f = 7; f >= 0; f--)
      board.push(position.board[r * 8 + f])
  }
  return { board, turn: position.turn }
}
