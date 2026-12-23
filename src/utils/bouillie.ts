import type { BoostStat } from '~/data/items/cocktails'

export type BouillieEffect
  = | { kind: 'boost', stat: BoostStat, percent: number }
    | { kind: 'heal', percent: number }
    | { kind: 'nothing', gag: 1 | 2 | 3 }

const STATS: BoostStat[] = [
  'attack',
  'defense',
  'vitality',
  'xp',
  'capture',
]

/** Tire ce que donne une gorgée de Bouillie : surtout du petit bon, parfois rien que la honte. */
export function rollBouillie(random: () => number = Math.random): BouillieEffect {
  const pick = random()
  const sub = random()
  if (pick < 0.5) {
    const stat = STATS[Math.floor(sub * STATS.length)]
    return {
      kind: 'boost',
      stat,
      percent: pick < 0.05
        ? 50
        : 10,
    }
  }
  if (pick < 0.7)
    return { kind: 'heal', percent: 30 }
  return { kind: 'nothing', gag: (Math.floor(sub * 3) + 1) as 1 | 2 | 3 }
}
