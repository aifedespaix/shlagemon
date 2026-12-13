export const BJ_MIN_STAKE = 5
export const BJ_MAX_STAKE = 250
/** Blackjack naturel payé 6 pour 5 : la mise revient avec 1,2 fois la mise. */
export const BJ_NATURAL_MULT = 2.2

/** Valeur d'une carte : 1 = as, 2-10, figures = 10. */
export type Card = number

export function drawCard(rng: () => number = Math.random): Card {
  return Math.min(10, 1 + Math.floor(rng() * 13))
}

/** Rang visuel d'une carte (pour l'affichage) : 1 → A, 10 → 10/J/Q/K selon `face`. */
export function cardLabel(card: Card, face = 0): string {
  if (card === 1)
    return 'A'
  if (card === 10)
    return ['10', 'J', 'Q', 'K'][face % 4]
  return String(card)
}

export interface HandValue {
  total: number
  soft: boolean
}

export function handValue(cards: readonly Card[]): HandValue {
  const total = cards.reduce((s, c) => s + c, 0)
  const hasAce = cards.includes(1)
  if (hasAce && total + 10 <= 21)
    return { total: total + 10, soft: true }
  return { total, soft: false }
}

export function isNatural(cards: readonly Card[]): boolean {
  return cards.length === 2 && handValue(cards).total === 21
}

export function isBust(cards: readonly Card[]): boolean {
  return handValue(cards).total > 21
}

/** Le croupier tire jusqu'à 17 (as compté 11 compris). */
export function dealerPlay(cards: Card[], rng: () => number = Math.random): Card[] {
  const hand = [...cards]
  while (handValue(hand).total < 17)
    hand.push(drawCard(rng))
  return hand
}

export type BjOutcome = 'blackjack' | 'win' | 'push' | 'lose' | 'bust'

/**
 * Issue d'une main terminée. Règle maison : un croupier qui fait 22 est à égalité.
 */
export function settle(player: readonly Card[], dealer: readonly Card[]): BjOutcome {
  if (isBust(player))
    return 'bust'
  const pn = isNatural(player)
  const dn = isNatural(dealer)
  if (pn && dn)
    return 'push'
  if (pn)
    return 'blackjack'
  if (dn)
    return 'lose'
  const pt = handValue(player).total
  const dt = handValue(dealer).total
  if (dt === 22)
    return 'push'
  if (dt > 22)
    return 'win'
  if (pt > dt)
    return 'win'
  if (pt === dt)
    return 'push'
  return 'lose'
}

/** Total rendu au joueur (mise comprise) pour une issue. */
export function bjPayout(outcome: BjOutcome, stake: number): number {
  switch (outcome) {
    case 'blackjack': return Math.floor(stake * BJ_NATURAL_MULT)
    case 'win': return stake * 2
    case 'push': return stake
    default: return 0
  }
}
