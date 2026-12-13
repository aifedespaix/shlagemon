/** Roulette américaine : 38 cases, ordre réel de la roue (0 en haut, puis dans le sens horaire). */
export const WHEEL_ORDER = [
  '0',
  '28',
  '9',
  '26',
  '30',
  '11',
  '7',
  '20',
  '32',
  '17',
  '5',
  '22',
  '34',
  '15',
  '3',
  '24',
  '36',
  '13',
  '1',
  '00',
  '27',
  '10',
  '25',
  '29',
  '12',
  '8',
  '19',
  '31',
  '18',
  '6',
  '21',
  '33',
  '16',
  '4',
  '23',
  '35',
  '14',
  '2',
] as const
export type Pocket = typeof WHEEL_ORDER[number]

const RED = new Set([
  1,
  3,
  5,
  7,
  9,
  12,
  14,
  16,
  18,
  19,
  21,
  23,
  25,
  27,
  30,
  32,
  34,
  36,
])

/** Mise maximale par tour, en jetons. */
export const ROULETTE_MAX_ROUND = 200
export const ROULETTE_CHIPS = [1, 5, 10, 25, 50, 100] as const

export type BetKey
  = | `n${string}`
    | 'd1' | 'd2' | 'd3'
    | 'red' | 'black' | 'even' | 'odd' | 'low' | 'high'

export type PocketColor = 'green' | 'red' | 'black'

export function pocketColor(p: Pocket): PocketColor {
  if (p === '0' || p === '00')
    return 'green'
  return RED.has(Number(p))
    ? 'red'
    : 'black'
}

/** Combien de fois la mise est rendue (mise comprise) si la case gagne. */
export function betMultiplier(key: BetKey): number {
  if (key[0] === 'n')
    return 36
  if (key === 'd1' || key === 'd2' || key === 'd3')
    return 3
  return 2
}

export function betWins(key: BetKey, p: Pocket): boolean {
  if (key[0] === 'n')
    return key.slice(1) === p
  if (p === '0' || p === '00')
    return false
  const n = Number(p)
  switch (key) {
    case 'd1': return n >= 1 && n <= 12
    case 'd2': return n >= 13 && n <= 24
    case 'd3': return n >= 25 && n <= 36
    case 'red': return RED.has(n)
    case 'black': return !RED.has(n)
    case 'even': return n % 2 === 0
    case 'odd': return n % 2 === 1
    case 'low': return n <= 18
    case 'high': return n >= 19
  }
  return false
}

export type Bets = Partial<Record<BetKey, number>>

export function totalBet(bets: Bets): number {
  return Object.values(bets).reduce<number>((s, v) => s + (v ?? 0), 0)
}

/** Total rendu au joueur (mises gagnantes × multiplicateur). */
export function roulettePayout(bets: Bets, p: Pocket): number {
  let total = 0
  for (const [key, stake] of Object.entries(bets) as [BetKey, number][]) {
    if (stake > 0 && betWins(key, p))
      total += stake * betMultiplier(key)
  }
  return total
}

export function spinPocket(rng: () => number = Math.random): Pocket {
  return WHEEL_ORDER[Math.floor(rng() * WHEEL_ORDER.length)]
}

/** Retour théorique d'une mise : 36/38 pour tous les paris. */
export const ROULETTE_RTP = 36 / 38
