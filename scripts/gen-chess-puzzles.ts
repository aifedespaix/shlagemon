/* eslint-disable node/prefer-global/process, no-unmodified-loop-condition */
/**
 * Offline search for the "Mat en N coups" puzzles. Run once:
 *   node --experimental-strip-types scripts/gen-chess-puzzles.ts <level> <count> <seed>
 * and paste the printed lines into `src/data/pc/chessPuzzles.ts`. Every puzzle
 * has exactly one first move that forces mate in N and no shorter mate.
 */
import { inCheck, legalMoves, mateDistance, matingMoves, toFen } from '../src/utils/chess.ts'
import { randomInt, seededRandom, shuffled } from '../src/utils/seededRandom.ts'

const [, , levelArg, countArg, seedArg] = process.argv
const level = Number(levelArg)
const count = Number(countArg)
const random = seededRandom(Number(seedArg ?? 1))

/** Pieces of each side for a level: white extras, black extras. */
const SETS: Record<number, { white: string[][], black: string[][] }> = {
  1: {
    white: [
      ['Q'],
      ['R'],
      ['Q', 'B'],
      ['R', 'R'],
      ['R', 'N'],
      ['Q', 'N'],
    ],
    black: [
      [],
      ['p', 'p', 'p'],
      ['p', 'p'],
      ['r'],
      ['b', 'p'],
      ['n', 'p', 'p'],
    ],
  },
  2: {
    white: [
      ['Q'],
      ['R', 'R'],
      ['Q', 'N'],
      ['R', 'B'],
      ['B', 'B', 'N'],
      ['Q', 'P'],
      ['R', 'N', 'P'],
    ],
    black: [
      ['p', 'p', 'p'],
      ['p', 'p', 'n'],
      ['r', 'p'],
      ['b', 'p', 'p'],
      ['n', 'p'],
      ['q'],
    ],
  },
  3: {
    white: [
      ['Q', 'N'],
      ['R', 'R'],
      ['Q', 'B'],
      ['R', 'B', 'N'],
      ['Q', 'P', 'P'],
      ['R', 'N', 'N'],
    ],
    black: [
      ['p', 'p', 'p'],
      ['r', 'p', 'p'],
      ['n', 'p', 'p'],
      ['b', 'p', 'p', 'p'],
      ['p', 'p', 'n', 'b'],
    ],
  },
}

function randomPosition() {
  const sets = SETS[level]
  const white = [
    'K',
    ...sets.white[randomInt(random, sets.white.length)],
  ]
  const black = [
    'k',
    ...sets.black[randomInt(random, sets.black.length)],
  ]
  const squares = shuffled(random, Array.from({ length: 64 }, (_, i) => i))
  const board = Array.from<string>({ length: 64 }).fill('')
  let k = 0
  for (const piece of [
    ...white,
    ...black,
  ]) {
    const pawn = piece === 'P' || piece === 'p'
    let sq = squares[k++]
    // Pawns never stand on the first or last rank.
    while (pawn && (Math.floor(sq / 8) === 0 || Math.floor(sq / 8) === 7))
      sq = squares[k++]
    board[sq] = piece
  }
  return { board: board as never[], turn: 'w' as const }
}

const found = new Set<string>()
const start = Date.now()
let tries = 0
while (found.size < count && Date.now() - start < 9 * 60_000) {
  tries++
  const pos = randomPosition()
  // Black must not be in check with White to move.
  if (inCheck({ ...pos, turn: 'b' }, 'b'))
    continue
  if (inCheck(pos, 'w') || !legalMoves(pos).length)
    continue
  const mates = matingMoves(pos, level)
  if (mates.length !== 1)
    continue
  if (level > 1 && mateDistance(pos, level - 1) !== null)
    continue
  const fen = toFen(pos)
  if (!found.has(fen)) {
    found.add(fen)
    console.log(`  '${fen}',`)
  }
}
console.error(`level ${level}: ${found.size} in ${tries} tries, ${Math.round((Date.now() - start) / 1000)} s`)
