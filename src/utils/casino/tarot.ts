/**
 * Tarot français à cinq joueurs (appel du roi) : cartes, règles de jeu et décompte.
 * Une carte est un entier 0-77 : 0-55 les quatre couleurs (couleur × 14 + rang - 1),
 * 56-76 les atouts 1 à 21, 77 l'excuse. Tout est pur et testable.
 */

export type TarotCard = number
export type TarotSuit = 'h' | 'd' | 's' | 'c'
export const TAROT_SUITS: readonly TarotSuit[] = ['h', 'd', 's', 'c']
export const TAROT_PLAYERS = 5
export const TAROT_HAND = 15
export const TAROT_DOG = 3
export const TAROT_EXCUSE: TarotCard = 77
export const TAROT_STAKES = [5, 10, 25, 50] as const
/** Le dépôt est de 4 × l'enjeu, et la perte comme le gain sont plafonnés à ce même montant. */
export const TAROT_DEPOSIT_MULT = 4

/** Enchères : 0 passe, 1 petite, 2 garde, 3 garde sans le chien, 4 garde contre le chien. */
export type TarotBid = 0 | 1 | 2 | 3 | 4
export const TAROT_BID_MULT: Record<TarotBid, number> = { 0: 0, 1: 1, 2: 2, 3: 4, 4: 6 }
/** Points à faire selon le nombre de bouts (0 à 3). */
export const TAROT_NEEDED = [56, 51, 41, 36] as const

export interface DecodedCard {
  kind: 'suit' | 'trump' | 'excuse'
  suit?: TarotSuit
  /** Rang 1-14 (11 valet, 12 cavalier, 13 dame, 14 roi) ou valeur de l'atout. */
  rank: number
}

export function decode(card: TarotCard): DecodedCard {
  if (card === TAROT_EXCUSE)
    return { kind: 'excuse', rank: 0 }
  if (card >= 56)
    return { kind: 'trump', rank: card - 55 }
  return { kind: 'suit', suit: TAROT_SUITS[Math.floor(card / 14)], rank: (card % 14) + 1 }
}

export function suitCard(suit: TarotSuit, rank: number): TarotCard {
  return TAROT_SUITS.indexOf(suit) * 14 + rank - 1
}
export const trumpCard = (n: number): TarotCard => 55 + n

export function isOudler(card: TarotCard): boolean {
  return card === TAROT_EXCUSE || card === trumpCard(1) || card === trumpCard(21)
}
export function isKing(card: TarotCard): boolean {
  const d = decode(card)
  return d.kind === 'suit' && d.rank === 14
}
export function isTrump(card: TarotCard): boolean {
  return card >= 56 && card < 77
}

/** Valeur en points : bouts et rois 4,5, dames 3,5, cavaliers 2,5, valets 1,5, le reste 0,5. */
export function cardPoints(card: TarotCard): number {
  if (isOudler(card))
    return 4.5
  const d = decode(card)
  if (d.kind === 'suit' && d.rank >= 11)
    return d.rank - 9.5
  return 0.5
}

export function buildDeck(): TarotCard[] {
  return Array.from({ length: 78 }, (_, i) => i)
}

export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Distribue 15 cartes à chacun des cinq joueurs et 3 au chien. */
export function deal(rng: () => number = Math.random): { hands: TarotCard[][], dog: TarotCard[] } {
  const deck = shuffle(buildDeck(), rng)
  const hands = Array.from({ length: TAROT_PLAYERS }, (_, p) => sortHand(deck.slice(p * TAROT_HAND, (p + 1) * TAROT_HAND)))
  return {
    hands,
    dog: deck.slice(TAROT_PLAYERS * TAROT_HAND),
  }
}

/** Tri d'affichage : atouts d'abord (décroissants), puis couleurs, excuse en tête. */
export function sortHand(cards: readonly TarotCard[]): TarotCard[] {
  const key = (c: TarotCard) => c === TAROT_EXCUSE
    ? 1000
    : isTrump(c)
      ? 500 + c
      : c
  return [...cards].sort((a, b) => key(b) - key(a))
}

export interface TrickPlay { player: number, card: TarotCard }

/** Couleur demandée par le pli : celle de la première carte autre que l'excuse. */
export function ledKind(trick: readonly TrickPlay[]): DecodedCard | null {
  for (const p of trick) {
    if (p.card !== TAROT_EXCUSE)
      return decode(p.card)
  }
  return null
}

/** Cartes que la main peut jouer : fournir, sinon couper, en surmontant quand c'est possible. */
export function playableCards(hand: readonly TarotCard[], trick: readonly TrickPlay[]): TarotCard[] {
  const led = ledKind(trick)
  if (!led)
    return [...hand]
  const excuse = hand.filter(c => c === TAROT_EXCUSE)
  const trumps = hand.filter(isTrump)
  const highestTrump = trick.reduce((m, p) => isTrump(p.card)
    ? Math.max(m, p.card)
    : m, 0)
  const mustTrump = (): TarotCard[] => {
    const higher = trumps.filter(c => c > highestTrump)
    return [
      ...(higher.length ? higher : trumps),
      ...excuse,
    ]
  }
  if (led.kind === 'trump') {
    return trumps.length
      ? mustTrump()
      : [...hand]
  }
  const same = hand.filter(c => decode(c).suit === led.suit)
  if (same.length) {
    return [
      ...same,
      ...excuse,
    ]
  }
  return trumps.length
    ? mustTrump()
    : [...hand]
}

/** Joueur qui remporte le pli : le plus gros atout, sinon la plus haute carte de la couleur demandée. */
export function trickWinner(trick: readonly TrickPlay[]): number {
  const trumps = trick.filter(p => isTrump(p.card))
  if (trumps.length) {
    return trumps.reduce((a, b) => b.card > a.card
      ? b
      : a).player
  }
  const led = ledKind(trick)
  const same = trick.filter(p => p.card !== TAROT_EXCUSE && decode(p.card).suit === led?.suit)
  if (!same.length)
    return trick[0].player
  return same.reduce((a, b) => decode(b.card).rank > decode(a.card).rank
    ? b
    : a).player
}

export function countOudlers(cards: readonly TarotCard[]): number {
  return cards.filter(isOudler).length
}

export function sumPoints(cards: readonly TarotCard[]): number {
  return cards.reduce((s, c) => s + cardPoints(c), 0)
}

/** Cartes que le preneur peut écarter (jamais roi, bout ni atout tant qu'il a mieux à écarter). */
export function discardable(hand: readonly TarotCard[]): TarotCard[] {
  const safe = hand.filter(c => !isKing(c) && !isOudler(c) && !isTrump(c))
  if (safe.length >= TAROT_DOG)
    return safe
  const withTrumps = hand.filter(c => !isKing(c) && !isOudler(c))
  if (withTrumps.length >= TAROT_DOG)
    return withTrumps
  return hand.filter(c => !isOudler(c))
}

export interface TarotScoreInput {
  bid: TarotBid
  /** Cartes gagnées par le camp du preneur (écart et chien compris). */
  takerCards: readonly TarotCard[]
  /** Dernier pli : cartes, vainqueur, et camp de chaque joueur (true = preneur). */
  lastTrick: readonly TrickPlay[]
  winnerIsTaker: boolean
  takerCamp: readonly boolean[]
  /** Transfert d'excuse : camp (preneur ou non) qui a joué l'excuse et celui qui a gagné son pli. */
  excuseTransfer?: { ownerIsTaker: boolean, winnerIsTaker: boolean }
}

export interface TarotScore {
  points: number
  oudlers: number
  needed: number
  diff: number
  won: boolean
  petitAuBout: -1 | 0 | 1
  /** Points de contrat vus du preneur (avant répartition entre les joueurs). */
  contract: number
}

/** Décompte d'une donne : le contrat vaut (25 + écart + petit au bout) × multiplicateur. */
export function scoreDeal(input: TarotScoreInput): TarotScore {
  let points = sumPoints(input.takerCards)
  const ex = input.excuseTransfer
  if (ex && ex.ownerIsTaker !== ex.winnerIsTaker) {
    points += ex.winnerIsTaker
      ? 0.5
      : -0.5
  }
  const oudlers = countOudlers(input.takerCards)
  const needed = TAROT_NEEDED[oudlers]
  const diff = points - needed
  const won = diff >= 0
  let petitAuBout: -1 | 0 | 1 = 0
  const petit = input.lastTrick.find(p => p.card === trumpCard(1))
  if (petit) {
    const petitIsTaker = input.takerCamp[petit.player]
    if (petitIsTaker === input.winnerIsTaker) {
      petitAuBout = input.winnerIsTaker
        ? 1
        : -1
    }
  }
  const base = (won
    ? 1
    : -1) * (25 + Math.abs(Math.round(diff)))
  const contract = (base + petitAuBout * 10) * TAROT_BID_MULT[input.bid]
  return {
    points,
    oudlers,
    needed,
    diff,
    won,
    petitAuBout,
    contract,
  }
}

/** Points gagnés ou perdus par chaque joueur : le preneur reçoit de chaque adversaire, son allié une fois. */
export function distribute(contract: number, taker: number, ally: number | null): number[] {
  const out = Array.from<number>({ length: TAROT_PLAYERS }).fill(0)
  const solo = ally === null || ally === taker
  for (let p = 0; p < TAROT_PLAYERS; p++) {
    if (p === taker)
      out[p] = contract * (solo ? 4 : 2)
    else if (!solo && p === ally)
      out[p] = contract
    else
      out[p] = -contract
  }
  return out
}

/** Points de tarot → jetons : 100 points valent un enjeu, avec un plafond de 4 enjeux dans les deux sens. */
export function pointsToChips(points: number, stake: number): number {
  const cap = stake * TAROT_DEPOSIT_MULT
  return Math.max(-cap, Math.min(cap, Math.round(points * stake / 100)))
}
