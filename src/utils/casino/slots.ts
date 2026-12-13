export const SLOT_SYMBOLS = [
  'beer',
  'paper',
  'frog',
  'poop',
  'diamond',
  'seven',
] as const
export type SlotSymbol = typeof SLOT_SYMBOLS[number]

/** Poids des symboles sur chaque rouleau (total 100). */
export const SLOT_WEIGHTS: Record<SlotSymbol, number> = {
  beer: 30,
  paper: 25,
  frog: 20,
  poop: 12,
  diamond: 8,
  seven: 5,
}
/** Multiplicateur de la mise pour trois symboles identiques. */
export const SLOT_TRIPLE: Record<SlotSymbol, number> = {
  beer: 5,
  paper: 6,
  frog: 15,
  poop: 40,
  diamond: 100,
  seven: 250,
}
/** Symboles dont deux exemplaires exactement rendent la mise. */
export const SLOT_REFUND: readonly SlotSymbol[] = ['beer', 'paper', 'frog']

export const SLOT_MIN_STAKE = 5
export const SLOT_MAX_STAKE = 250

export function drawSymbol(rng: () => number = Math.random): SlotSymbol {
  let r = rng() * 100
  for (const s of SLOT_SYMBOLS) {
    r -= SLOT_WEIGHTS[s]
    if (r < 0)
      return s
  }
  return 'beer'
}

export function spinReels(rng: () => number = Math.random): [SlotSymbol, SlotSymbol, SlotSymbol] {
  return [
    drawSymbol(rng),
    drawSymbol(rng),
    drawSymbol(rng),
  ]
}

/** Total rendu au joueur pour une ligne (ligne du milieu). */
export function slotPayout(reels: readonly SlotSymbol[], stake: number): number {
  const [a, b, c] = reels
  if (a === b && b === c)
    return stake * SLOT_TRIPLE[a]
  const pair = a === b
    ? a
    : b === c
      ? b
      : a === c
        ? a
        : null
  if (pair && SLOT_REFUND.includes(pair))
    return stake
  return 0
}

/** Retour théorique calculé sur les poids. */
export function slotRtp(): number {
  const p = (s: SlotSymbol) => SLOT_WEIGHTS[s] / 100
  let rtp = 0
  for (const s of SLOT_SYMBOLS) {
    rtp += p(s) ** 3 * SLOT_TRIPLE[s]
    if (SLOT_REFUND.includes(s))
      rtp += 3 * p(s) ** 2 * (1 - p(s))
  }
  return rtp
}
