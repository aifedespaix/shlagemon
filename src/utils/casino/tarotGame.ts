import type { CasinoStyle } from './opponents'
import type { TarotBid, TarotCard, TarotScore, TarotSuit, TrickPlay } from './tarot'
import { opponentById } from './opponents'
import {
  cardPoints,
  deal,
  decode,
  discardable,
  distribute,
  isKing,
  isOudler,
  isTrump,
  playableCards,
  pointsToChips,
  scoreDeal,
  suitCard,
  TAROT_DEPOSIT_MULT,
  TAROT_DOG,
  TAROT_EXCUSE,
  TAROT_HAND,
  TAROT_PLAYERS,
  TAROT_SUITS,
  trickWinner,
  trumpCard,
} from './tarot'

export type TarotPhase = 'bid' | 'discard' | 'call' | 'play' | 'done'

export interface TarotResult {
  score: TarotScore
  deltas: number[]
  /** Gain ou perte nette du joueur, en jetons (dépôt non compris). */
  chips: number
}

/** Une partie complète. Le joueur est toujours l'indice 0 ; les adversaires sont 1 à 4. */
export interface TarotState {
  stake: number
  deposit: number
  opponents: string[]
  dealer: number
  hands: TarotCard[][]
  dog: TarotCard[]
  phase: TarotPhase
  bids: (TarotBid | null)[]
  turn: number
  taker: number | null
  bid: TarotBid
  discard: TarotCard[]
  calledSuit: TarotSuit | null
  ally: number | null
  allyRevealed: boolean
  trick: TrickPlay[]
  trickNo: number
  piles: TarotCard[][]
  excuse: { player: number, winner: number } | null
  lastTrick: TrickPlay[]
  lastWinner: number | null
  redeals: number
  result: TarotResult | null
}

type Rng = () => number

export function styleOf(state: TarotState, player: number): CasinoStyle {
  return opponentById(state.opponents[player - 1]).style
}

function startDeal(state: TarotState, rng: Rng) {
  const d = deal(rng)
  state.hands = d.hands
  state.dog = d.dog
  state.phase = 'bid'
  state.bids = Array.from<TarotBid | null>({ length: TAROT_PLAYERS }).fill(null)
  state.turn = (state.dealer + 1) % TAROT_PLAYERS
  state.taker = null
  state.bid = 0
  state.discard = []
  state.calledSuit = null
  state.ally = null
  state.allyRevealed = false
  state.trick = []
  state.trickNo = 0
  state.piles = [[], [], [], [], []]
  state.excuse = null
  state.lastTrick = []
  state.lastWinner = null
}

export function newTarotGame(stake: number, opponents: string[], rng: Rng = Math.random): TarotState {
  const state = {
    stake,
    deposit: stake * TAROT_DEPOSIT_MULT,
    opponents,
    dealer: Math.floor(rng() * TAROT_PLAYERS),
    redeals: 0,
    result: null,
  } as TarotState
  startDeal(state, rng)
  return state
}

/** Enchère la plus haute posée jusqu'ici. */
export function highestBid(state: TarotState): TarotBid {
  return state.bids.reduce<TarotBid>((m, b) => (b ?? 0) > m
    ? (b as TarotBid)
    : m, 0)
}

export function canBid(state: TarotState, bid: TarotBid): boolean {
  return state.phase === 'bid' && (bid === 0 || bid > highestBid(state))
}

/** Enregistre l'enchère du joueur dont c'est le tour ; clôt les enchères au cinquième. */
export function placeBid(state: TarotState, bid: TarotBid, rng: Rng = Math.random): boolean {
  if (!canBid(state, bid))
    return false
  state.bids[state.turn] = bid
  if (state.bids.every(b => b !== null)) {
    closeBids(state, rng)
    return true
  }
  state.turn = (state.turn + 1) % TAROT_PLAYERS
  return true
}

function closeBids(state: TarotState, rng: Rng) {
  const top = highestBid(state)
  if (top === 0) {
    state.redeals++
    state.dealer = (state.dealer + 1) % TAROT_PLAYERS
    startDeal(state, rng)
    return
  }
  state.bid = top
  state.taker = state.bids.findIndex(b => b === top)
  state.turn = state.taker
  if (top <= 2) {
    state.hands[state.taker] = [
      ...state.hands[state.taker],
      ...state.dog,
    ].sort((a, b) => b - a)
    state.phase = 'discard'
  }
  else {
    state.phase = 'call'
  }
}

/** Le preneur écarte trois cartes (le chien est déjà dans sa main). */
export function doDiscard(state: TarotState, cards: TarotCard[]): boolean {
  if (state.phase !== 'discard' || state.taker === null || cards.length !== TAROT_DOG)
    return false
  const hand = state.hands[state.taker]
  const allowed = discardable(hand)
  if (new Set(cards).size !== TAROT_DOG || !cards.every(c => allowed.includes(c)))
    return false
  state.hands[state.taker] = hand.filter(c => !cards.includes(c))
  state.discard = cards
  state.phase = 'call'
  return true
}

/** Appelle le roi d'une couleur : son détenteur devient l'allié, révélé quand il le joue. */
export function callKing(state: TarotState, suit: TarotSuit): boolean {
  if (state.phase !== 'call' || state.taker === null)
    return false
  const king = suitCard(suit, 14)
  const holder = state.hands.findIndex(h => h.includes(king))
  state.calledSuit = suit
  state.ally = holder === -1
    ? state.taker
    : holder
  state.allyRevealed = state.ally === state.taker
  state.phase = 'play'
  state.turn = (state.dealer + 1) % TAROT_PLAYERS
  return true
}

export function legalCards(state: TarotState, player: number): TarotCard[] {
  return playableCards(state.hands[player], state.trick)
}

export function isTakerCamp(state: TarotState, player: number): boolean {
  return player === state.taker || player === state.ally
}

/** Joue une carte ; résout le pli au cinquième, la donne au quinzième. */
export function playCard(state: TarotState, card: TarotCard): boolean {
  if (state.phase !== 'play' || !legalCards(state, state.turn).includes(card))
    return false
  const player = state.turn
  state.hands[player] = state.hands[player].filter(c => c !== card)
  state.trick.push({ player, card })
  if (state.calledSuit && card === suitCard(state.calledSuit, 14))
    state.allyRevealed = true
  if (state.trick.length < TAROT_PLAYERS) {
    state.turn = (player + 1) % TAROT_PLAYERS
    return true
  }
  const winner = trickWinner(state.trick)
  for (const p of state.trick) {
    if (p.card === TAROT_EXCUSE) {
      state.piles[p.player].push(p.card)
      state.excuse = { player: p.player, winner }
    }
    else {
      state.piles[winner].push(p.card)
    }
  }
  state.lastTrick = state.trick
  state.lastWinner = winner
  state.trick = []
  state.trickNo++
  if (state.trickNo >= TAROT_HAND) {
    finish(state)
    return true
  }
  state.turn = winner
  return true
}

function finish(state: TarotState) {
  const taker = state.taker as number
  const camp = Array.from({ length: TAROT_PLAYERS }, (_, p) => isTakerCamp(state, p))
  const cards = state.piles.filter((_, p) => camp[p]).flat()
  if (state.bid <= 2)
    cards.push(...state.discard)
  else if (state.bid === 3)
    cards.push(...state.dog)
  const score = scoreDeal({
    bid: state.bid,
    takerCards: cards,
    lastTrick: state.lastTrick,
    winnerIsTaker: camp[state.lastWinner as number],
    takerCamp: camp,
    excuseTransfer: state.excuse
      ? { ownerIsTaker: camp[state.excuse.player], winnerIsTaker: camp[state.excuse.winner] }
      : undefined,
  })
  const deltas = distribute(score.contract, taker, state.ally)
  state.result = {
    score,
    deltas,
    chips: pointsToChips(deltas[0], state.stake),
  }
  state.phase = 'done'
}

/* ------------------------------------------------------------------ IA */

const STYLE_SHIFT: Record<CasinoStyle, number> = {
  serre: 3,
  agressif: -1,
  bluffeur: -2,
  joueur: 0,
}

/** Estimation de la force d'une main : atouts, bouts, gros atouts, rois, couleurs courtes. */
export function handStrength(hand: readonly TarotCard[]): number {
  const trumps = hand.filter(isTrump)
  let s = trumps.length
  s += hand.filter(isOudler).length * 3
  s += trumps.filter(c => c >= trumpCard(15) && c !== trumpCard(21)).length * 1.5
  s += hand.filter(isKing).length * 1.5
  s += hand.filter(c => decode(c).kind === 'suit' && decode(c).rank === 13).length * 0.5
  for (const suit of TAROT_SUITS) {
    if (hand.filter(c => decode(c).suit === suit).length <= 1)
      s += 1
  }
  return s
}

export function aiBid(state: TarotState, player: number, rng: Rng = Math.random): TarotBid {
  const s = handStrength(state.hands[player]) - STYLE_SHIFT[styleOf(state, player)] + (rng() - 0.5) * 3
  const wanted: TarotBid = s >= 28
    ? 4
    : s >= 22
      ? 3
      : s >= 17
        ? 2
        : s >= 13
          ? 1
          : 0
  return wanted > highestBid(state)
    ? wanted
    : 0
}

function suitCount(hand: readonly TarotCard[], suit: TarotSuit) {
  return hand.filter(c => decode(c).suit === suit).length
}

export function aiDiscard(hand: readonly TarotCard[]): TarotCard[] {
  const cands = discardable(hand)
  const rank = (c: TarotCard) => {
    const d = decode(c)
    return d.kind === 'suit'
      ? suitCount(hand, d.suit as TarotSuit) * 20 + d.rank
      : 400 + d.rank
  }
  return [...cands].sort((a, b) => rank(a) - rank(b)).slice(0, TAROT_DOG)
}

export function aiCallSuit(hand: readonly TarotCard[]): TarotSuit {
  const missing = TAROT_SUITS.filter(s => !hand.includes(suitCard(s, 14)))
  if (!missing.length)
    return 'h'
  return missing.reduce((a, b) => suitCount(hand, b) > suitCount(hand, a)
    ? b
    : a)
}

function cardStrength(c: TarotCard): number {
  const d = decode(c)
  return d.kind === 'trump'
    ? 100 + d.rank
    : d.kind === 'excuse'
      ? -1
      : d.rank
}

function isFriend(state: TarotState, me: number, other: number): boolean {
  if (me === other)
    return true
  if (me === state.taker)
    return state.allyRevealed && other === state.ally
  if (me === state.ally)
    return other === state.taker
  return state.allyRevealed
    ? other !== state.taker && other !== state.ally
    : false
}

export type CardReason = 'forced' | 'leadTrump' | 'leadKing' | 'leadLong' | 'leadAny' | 'giveFriend' | 'winCheap' | 'excuse' | 'dump'

/** Choix d'une carte et raison courte (sert aussi au bouton « Conseil »). */
export function chooseCard(state: TarotState, player: number, rng: Rng = Math.random): { card: TarotCard, reason: CardReason } {
  const hand = state.hands[player]
  const legal = legalCards(state, player)
  if (legal.length === 1)
    return { card: legal[0], reason: 'forced' }
  const plain = legal.filter(c => c !== TAROT_EXCUSE)
  const lowest = (cs: TarotCard[]) => [...cs].sort((a, b) => cardStrength(a) - cardStrength(b))[0]
  const pool = plain.length ? plain : legal
  const notPetit = pool.filter(c => c !== trumpCard(1))
  const safe = notPetit.length ? notPetit : pool

  if (!state.trick.length) {
    const mine = isTakerCamp(state, player) && (player === state.taker || state.allyRevealed || player === state.ally)
    const trumps = hand.filter(c => isTrump(c) && !isOudler(c))
    if (mine && trumps.length >= 4 && rng() < 0.7)
      return { card: [...trumps].sort((a, b) => b - a)[0], reason: 'leadTrump' }
    const kings = legal.filter(c => isKing(c) && suitCount(hand, decode(c).suit as TarotSuit) >= 3)
    if (kings.length && rng() < 0.5)
      return { card: kings[0], reason: 'leadKing' }
    const suited = safe.filter(c => decode(c).kind === 'suit')
    if (suited.length) {
      const longest = TAROT_SUITS.reduce((a, b) => suitCount(hand, b) > suitCount(hand, a)
        ? b
        : a)
      const inLongest = suited.filter(c => decode(c).suit === longest)
      return inLongest.length
        ? {
            card: lowest(inLongest),
            reason: 'leadLong',
          }
        : {
            card: lowest(suited),
            reason: 'leadAny',
          }
    }
    return {
      card: lowest(safe),
      reason: 'leadAny',
    }
  }

  const winner = trickWinner(state.trick)
  const beats = (c: TarotCard) => trickWinner([
    ...state.trick,
    { player, card: c },
  ]) === player
  if (isFriend(state, player, winner)) {
    const givable = plain.filter(c => !isOudler(c)).sort((a, b) => cardPoints(b) - cardPoints(a))
    return givable.length
      ? { card: givable[0], reason: 'giveFriend' }
      : {
          card: lowest(pool),
          reason: 'dump',
        }
  }
  const winning = safe.filter(beats)
  if (winning.length) {
    return {
      card: lowest(winning),
      reason: 'winCheap',
    }
  }
  if (legal.includes(TAROT_EXCUSE) && rng() < 0.35)
    return { card: TAROT_EXCUSE, reason: 'excuse' }
  return {
    card: lowest(safe.some(c => !isOudler(c))
      ? safe.filter(c => !isOudler(c))
      : safe),
    reason: 'dump',
  }
}

export function aiCard(state: TarotState, player: number, rng: Rng = Math.random): TarotCard {
  return chooseCard(state, player, rng).card
}

/** Enchère conseillée au joueur (sans hasard, sans style) et sa force estimée. */
export function adviseBid(state: TarotState, player = 0): { bid: TarotBid, strength: number } {
  const strength = handStrength(state.hands[player])
  const wanted: TarotBid = strength >= 28
    ? 4
    : strength >= 22
      ? 3
      : strength >= 17
        ? 2
        : strength >= 13
          ? 1
          : 0
  return {
    bid: wanted > highestBid(state)
      ? wanted
      : 0,
    strength: Math.round(strength),
  }
}

/** Les trois cartes à écarter conseillées (couleurs courtes, petites cartes). */
export function adviseDiscard(state: TarotState, player = 0): TarotCard[] {
  return aiDiscard(state.hands[player])
}

/** Roi à appeler conseillé : celui qu'on n'a pas, dans la couleur où l'on est le plus long. */
export function adviseCall(state: TarotState, player = 0): TarotSuit {
  return aiCallSuit(state.hands[player])
}

/** Fait agir le joueur courant s'il n'est pas humain. Renvoie une courte description de l'action. */
export function aiStep(state: TarotState, rng: Rng = Math.random): { kind: 'bid' | 'discard' | 'call' | 'card', player: number } | null {
  const player = state.turn
  if (player === 0 || state.phase === 'done')
    return null
  if (state.phase === 'bid') {
    placeBid(state, aiBid(state, player, rng), rng)
    return { kind: 'bid', player }
  }
  if (state.phase === 'discard') {
    doDiscard(state, aiDiscard(state.hands[player]))
    return { kind: 'discard', player }
  }
  if (state.phase === 'call') {
    callKing(state, aiCallSuit(state.hands[player]))
    return { kind: 'call', player }
  }
  playCard(state, aiCard(state, player, rng))
  return { kind: 'card', player }
}
