/**
 * Seeded random numbers, so a puzzle can be generated again from its seed
 * (daily puzzles, tests).
 */

/** Turns any words and numbers into a 32-bit seed (FNV-1a). */
export function hashSeed(...parts: (string | number)[]): number {
  let h = 0x811C9DC5
  for (const ch of parts.join('|')) {
    h ^= ch.codePointAt(0)!
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** A generator of numbers in [0, 1) that always gives the same sequence for a seed (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** An integer in [0, max). */
export function randomInt(random: () => number, max: number): number {
  return Math.floor(random() * max)
}

/** A random item of a non-empty list. */
export function pick<T>(random: () => number, list: readonly T[]): T {
  return list[randomInt(random, list.length)]
}

/** A shuffled copy of a list (Fisher-Yates). */
export function shuffled<T>(random: () => number, list: readonly T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(random, i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** A seed for a new puzzle, from the clock: each call differs. */
export function freshSeed(...parts: (string | number)[]): number {
  return hashSeed(...parts, Date.now(), Math.random())
}
