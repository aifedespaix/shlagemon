/**
 * Poker Texas hold'em : cartes, évaluation des mains, pots annexes.
 * Une carte est un entier 0-51 : couleur = ⌊c / 13⌋ (0 pique, 1 cœur, 2 carreau, 3 trèfle),
 * rang = c % 13 + 2 (2 à 14, l'as vaut 14 ou 1 dans la quinte basse).
 */

export type PokerCard = number

export const POKER_BUY_INS = [20, 50, 100, 250] as const
/** La partie s'arrête quand le tapis atteint ce multiple du tapis de départ. */
export const POKER_CAP_MULT = 3
/** Commission du patron sur chaque pot gagné, en pour cent. */
export const POKER_RAKE_PCT = 5

export const rankOf = (c: PokerCard): number => (c % 13) + 2
export const suitOf = (c: PokerCard): number => Math.floor(c / 13)

export function shuffleDeck(rng: () => number = Math.random): PokerCard[] {
  const a = Array.from({ length: 52 }, (_, i) => i)
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Catégories, de la plus faible à la plus forte. */
export const HAND_CATEGORIES = [
  'highCard',
  'pair',
  'twoPair',
  'trips',
  'straight',
  'flush',
  'fullHouse',
  'quads',
  'straightFlush',
] as const
export type HandCategory = (typeof HAND_CATEGORIES)[number]

export interface HandRank {
  category: HandCategory
  /** Valeur comparable : plus grande = meilleure main. */
  score: number
  /** Les cinq cartes de la meilleure main. */
  cards: PokerCard[]
}

/** Rang le plus haut d'une quinte dans ces rangs (as bas compris), ou 0. */
function straightHigh(ranks: readonly number[]): number {
  const set = new Set(ranks)
  if (set.has(14))
    set.add(1)
  for (let high = 14; high >= 5; high--) {
    let ok = true
    for (let k = 0; k < 5; k++) {
      if (!set.has(high - k)) {
        ok = false
        break
      }
    }
    if (ok)
      return high
  }
  return 0
}

function encode(category: number, kickers: readonly number[]): number {
  let s = category
  for (let i = 0; i < 5; i++)
    s = s * 15 + (kickers[i] ?? 0)
  return s
}

/** Évalue exactement cinq cartes. */
export function evaluate5(cards: readonly PokerCard[]): HandRank {
  const ranks = cards.map(rankOf).sort((a, b) => b - a)
  const flush = cards.every(c => suitOf(c) === suitOf(cards[0]))
  const sHigh = straightHigh(ranks)
  const counts = new Map<number, number>()
  for (const r of ranks)
    counts.set(r, (counts.get(r) ?? 0) + 1)
  const groups = [
    ...counts.entries(),
  ].sort((a, b) => b[1] - a[1] || b[0] - a[0])
  const kick = groups.map(g => g[0])
  const shape = groups.map(g => g[1]).join('')
  const make = (cat: number, k: readonly number[]): HandRank => ({
    category: HAND_CATEGORIES[cat],
    score: encode(cat, k),
    cards: [...cards],
  })
  if (flush && sHigh)
    return make(8, [sHigh])
  if (shape === '41')
    return make(7, kick)
  if (shape === '32')
    return make(6, kick)
  if (flush)
    return make(5, ranks)
  if (sHigh)
    return make(4, [sHigh])
  if (shape === '311')
    return make(3, kick)
  if (shape === '221')
    return make(2, kick)
  if (shape === '2111')
    return make(1, kick)
  return make(0, ranks)
}

/** Meilleure main de cinq cartes parmi cinq à sept. */
export function bestHand(cards: readonly PokerCard[]): HandRank {
  if (cards.length === 5)
    return evaluate5(cards)
  let best: HandRank | null = null
  const n = cards.length
  const pick: PokerCard[] = []
  const rec = (start: number) => {
    if (pick.length === 5) {
      const r = evaluate5(pick)
      if (!best || r.score > best.score)
        best = r
      return
    }
    for (let i = start; i < n; i++) {
      pick.push(cards[i])
      rec(i + 1)
      pick.pop()
    }
  }
  rec(0)
  return best as unknown as HandRank
}

export interface Pot {
  amount: number
  /** Joueurs qui peuvent le gagner. */
  eligible: number[]
}

/**
 * Découpe les mises totales en pot principal et pots annexes.
 * `folded` : ceux qui ont mis mais ne peuvent plus gagner.
 */
export function buildPots(totals: readonly number[], folded: readonly boolean[]): Pot[] {
  const levels = [
    ...new Set(totals.filter((t, i) => t > 0 && !folded[i])),
  ].sort((a, b) => a - b)
  const pots: Pot[] = []
  let prev = 0
  for (const level of levels) {
    let amount = 0
    for (let i = 0; i < totals.length; i++)
      amount += Math.max(0, Math.min(totals[i], level) - prev)
    const eligible = totals.map((t, i) => (t >= level && !folded[i])
      ? i
      : -1).filter(i => i >= 0)
    if (amount > 0)
      pots.push({ amount, eligible })
    prev = level
  }
  // mises de joueurs couchés au-dessus du plus haut niveau : rendues au dernier pot
  const rest = totals.reduce((s, t) => s + t, 0) - pots.reduce((s, p) => s + p.amount, 0)
  if (rest > 0 && pots.length)
    pots[pots.length - 1].amount += rest
  return pots
}

/** Blinds fixes proportionnelles au tapis de départ. */
export function blindsFor(buyIn: number): { small: number, big: number } {
  const small = Math.max(1, Math.round(buyIn / 40))
  return { small, big: small * 2 }
}

export function rake(amount: number): number {
  return Math.floor(amount * POKER_RAKE_PCT / 100)
}
