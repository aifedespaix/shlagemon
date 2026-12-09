import type { PcGameLevel } from '~/data/pc/games'
import type { ChessPosition } from '~/utils/chess'
import { fromFen, mirror } from '~/utils/chess'

/**
 * "Mat en N coups" problems: White to move, piece placement of each one. Each
 * has exactly one first move that forces mate in N moves and no shorter mate
 * (checked by `chessPuzzles.spec.ts`). Found by `scripts/gen-chess-puzzles.ts`.
 */
export const CHESS_PUZZLES: Record<PcGameLevel, string[]> = {
  1: [
    '8/4B3/3Q4/8/8/1K6/8/k7',
    '8/8/8/8/6R1/1N1K4/8/3k4',
    '8/8/3K4/8/8/2R5/R7/7k',
    '8/7k/8/R7/2K5/6R1/8/8',
    'k7/8/1K2Np2/8/8/8/4p3/2R5',
    '5r2/8/8/5R2/8/1K4R1/8/7k',
    '8/6p1/8/5p2/8/4pQ2/4K2k/7B',
    '8/8/8/3Q4/7p/4kp2/8/B2K4',
    'k1K5/8/7R/pN1p4/8/8/8/8',
    'k7/8/K7/3R4/8/8/8/8',
    '4R3/8/8/k1K4n/3p4/8/1p6/8',
    '8/8/3B4/5Q2/8/3K4/8/3k4',
    '3k4/6Q1/4K1p1/5B2/8/8/3b4/8',
    '8/6p1/3n4/2K2p2/8/2Q5/6B1/3k4',
    '2B5/8/8/8/8/5Q2/k1K5/8',
    '1k6/8/K7/8/4Q3/8/8/8',
    '8/4n2R/8/8/3p2K1/p7/5R2/2k5',
    '8/8/8/2N5/8/k1K5/7Q/8',
    '4k3/8/3K4/3Q4/8/8/8/8',
    '3K4/8/2p3pk/8/8/8/5pQ1/1B6',
    '7k/1N3R2/6K1/8/6p1/1p6/5p2/8',
    'k7/8/K2p4/3p4/6R1/8/p7/8',
    '8/Q6b/8/8/5K1k/4p3/4B3/8',
    '4b3/8/3pQ3/3K4/8/3k4/8/1N6',
  ],
  2: [
    '8/2R4R/6K1/3k4/2pp4/8/8/1n6',
    '6k1/7N/5p2/5P1K/1p6/5p2/R7/8',
    '8/5P2/2r2k2/Q7/1K1p4/8/8/8',
    '7K/6R1/8/4r3/8/1p2R3/7k/8',
    '8/p4p2/2p5/4Q3/2KP4/8/8/k7',
    '8/k7/2K5/8/2p5/8/3p1p2/7Q',
    '6R1/6p1/3R4/2p5/8/6K1/7n/4k3',
    '8/8/8/3pp3/K7/3R2p1/1k6/2R5',
    'n7/4pP2/8/8/p7/2Q4K/4k3/8',
    '8/2k5/3p4/2NQ4/5K2/p5p1/8/8',
    '8/2K1k3/8/5R2/8/2p2p2/5p2/R7',
    '4N3/8/3Q4/1k1pp3/8/1K6/6p1/8',
    '3k4/K2P4/8/2p1Q3/8/8/5p2/2b5',
    '4k3/8/8/B1pR2K1/1p2p3/8/8/8',
    '8/4K3/2p5/3Np3/8/4p3/Q7/7k',
    '4N3/5Q2/K1k5/5p2/8/4p3/8/6b1',
    '5k2/Q7/8/5K2/5p2/8/1p2p3/8',
    '6k1/2R5/6K1/6b1/8/2p5/1pB5/8',
    '1N6/k1K5/4p3/8/8/2Q5/r7/8',
    '4R3/k7/3R4/8/1np5/8/7K/8',
  ],
  3: [
    '8/8/4N3/8/2p3Q1/p7/4pk2/7K',
    '4k3/8/3B4/3Q4/3p1p2/1K6/3p4/5b2',
    '8/8/3p4/1K6/3R4/1p5k/3p4/1R6',
    '8/6p1/4Rp2/R7/2p5/8/3K4/7k',
    '8/K7/1Q5p/6n1/8/k7/7p/7B',
    '2R4K/8/8/k1p3p1/8/8/2p5/7R',
    'k7/6R1/2p5/7p/8/4K3/8/2r4R',
    '5k2/2Q5/p4p2/8/5N2/8/2p2K2/8',
    '8/2P5/1Q1p4/8/2k5/7p/2P3p1/2K5',
    '1n6/2P2Q2/4K3/3P4/8/8/p1p5/k7',
    'Q6K/3P3p/8/1p2k3/8/p5P1/8/8',
    '8/6p1/1p6/2QK4/8/1p6/8/2B4k',
    '6K1/8/2p1p1kP/8/4P3/8/3p4/Q3b3',
    '1n6/P4k1p/2pQ3K/8/5P2/2b5/8/8',
    'N7/5Q2/8/8/1k1K4/p7/7p/3n4',
    '8/7k/P7/2Q3K1/P1n5/4p3/6p1/8',
    '8/2n4B/6p1/3p4/8/8/8/k2K3Q',
    '8/B7/8/1pp5/1Q6/8/2K3p1/5k2',
    '5Q2/4K3/p3pnk1/8/8/6P1/6P1/8',
    '8/8/7p/5n2/B7/6Q1/1K2k2p/8',
  ],
}

/** A random problem of a level, sometimes seen in a mirror so that it feels new. */
export function pickChessPuzzle(level: PcGameLevel, random: () => number = Math.random): ChessPosition {
  const pool = CHESS_PUZZLES[level]
  const position = fromFen(pool[Math.floor(random() * pool.length)])
  return random() < 0.5
    ? mirror(position)
    : position
}
