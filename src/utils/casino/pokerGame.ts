import type { CasinoStyle } from './opponents'
import type { HandCategory, PokerCard, Pot } from './poker'
import { opponentById } from './opponents'
import {
  bestHand,
  blindsFor,
  buildPots,
  rankOf,
  shuffleDeck,
  suitOf,
} from './poker'

export const POKER_SEATS = 5
export type PokerStreet = 'pre' | 'flop' | 'turn' | 'river' | 'showdown'
export type PokerActionKind = 'fold' | 'check' | 'call' | 'raise' | 'allin'

export interface PokerAction {
  kind: PokerActionKind
  /** Pour `raise` : mise totale visée sur ce tour. */
  to?: number
}

export interface PokerShowdownRow {
  player: number
  category: HandCategory
  cards: PokerCard[]
  won: number
}

export interface PokerHandResult {
  /** Gain net de chaque joueur sur la main (mise retirée). */
  net: number[]
  showdown: PokerShowdownRow[] | null
  /** Vainqueur(s), même sans abattage. */
  winners: number[]
}

export interface PokerState {
  buyIn: number
  stacks: number[]
  opponents: string[]
  handNo: number
  dealer: number
  deck: PokerCard[]
  hole: PokerCard[][]
  board: PokerCard[]
  street: PokerStreet
  /** Mise de chacun sur ce tour. */
  bets: number[]
  /** Mise de chacun sur toute la main. */
  totals: number[]
  folded: boolean[]
  allIn: boolean[]
  /** A déjà parlé depuis la dernière relance. */
  acted: boolean[]
  currentBet: number
  minRaise: number
  turn: number
  /** Joueurs dans la main (tapis non nul au départ). */
  inHand: boolean[]
  lastAction: ({ kind: PokerActionKind, amount: number, bluff?: boolean } | null)[]
  pots: Pot[]
  result: PokerHandResult | null
  over: 'bust' | 'alone' | 'quit' | null
  /** Main en attente de la suivante. */
  between: boolean
  /** Partie offerte (quête) : les mains du joueur sont truquées tant qu'il n'a pas de gain. */
  rigged?: boolean
  /** La main en cours est imperdable au jeu (le joueur a un carré que rien ne bat). */
  golden?: boolean
}

type Rng = () => number

export function newPokerGame(buyIn: number, opponents: string[], rng: Rng = Math.random): PokerState {
  const s: PokerState = {
    buyIn,
    stacks: Array.from<number>({ length: POKER_SEATS }).fill(buyIn),
    opponents,
    handNo: 0,
    dealer: Math.floor(rng() * POKER_SEATS),
    deck: [],
    hole: [],
    board: [],
    street: 'pre',
    bets: [],
    totals: [],
    folded: [],
    allIn: [],
    acted: [],
    currentBet: 0,
    minRaise: 0,
    turn: 0,
    inHand: [],
    lastAction: [],
    pots: [],
    result: null,
    over: null,
    between: true,
  }
  return s
}

export function styleOfSeat(state: PokerState, seat: number): CasinoStyle {
  return opponentById(state.opponents[seat - 1]).style
}

function nextSeat(state: PokerState, from: number, pred: (i: number) => boolean): number {
  for (let k = 1; k <= POKER_SEATS; k++) {
    const i = (from + k) % POKER_SEATS
    if (pred(i))
      return i
  }
  return from
}

function post(state: PokerState, p: number, amount: number) {
  const a = Math.min(amount, state.stacks[p])
  state.stacks[p] -= a
  state.bets[p] += a
  state.totals[p] += a
  if (state.stacks[p] === 0)
    state.allIn[p] = true
}

/** Lance une nouvelle main : blinds, cartes privées, premier à parler. */
export function startHand(state: PokerState, rng: Rng = Math.random): boolean {
  const alive = state.stacks.map(s => s > 0)
  if (alive.filter(Boolean).length < 2 || !alive[0])
    return false
  state.handNo++
  state.dealer = nextSeat(state, state.dealer, i => alive[i])
  state.deck = shuffleDeck(rng)
  state.inHand = alive
  state.hole = Array.from({ length: POKER_SEATS }, (_, i) => alive[i]
    ? [
        state.deck.pop() as number,
        state.deck.pop() as number,
      ]
    : [])
  state.board = []
  state.street = 'pre'
  state.bets = Array.from<number>({ length: POKER_SEATS }).fill(0)
  state.totals = Array.from<number>({ length: POKER_SEATS }).fill(0)
  state.folded = alive.map(a => !a)
  state.allIn = Array.from<boolean>({ length: POKER_SEATS }).fill(false)
  state.acted = Array.from<boolean>({ length: POKER_SEATS }).fill(false)
  state.lastAction = Array.from<PokerState['lastAction'][number]>({ length: POKER_SEATS }).fill(null)
  state.pots = []
  state.result = null
  state.between = false
  state.golden = !!state.rigged && state.stacks[0] <= state.buyIn
  if (state.golden)
    rigHand(state, rng)
  const { small, big } = blindsFor(state.buyIn)
  const headsUp = alive.filter(Boolean).length === 2
  const sb = headsUp
    ? state.dealer
    : nextSeat(state, state.dealer, i => alive[i])
  const bb = nextSeat(state, sb, i => alive[i])
  post(state, sb, small)
  post(state, bb, big)
  state.currentBet = big
  state.minRaise = big
  state.turn = nextSeat(state, bb, i => alive[i] && !state.allIn[i])
  if (headsUp)
    state.turn = sb
  if (!canAct(state, state.turn))
    state.turn = nextSeat(state, state.turn, i => canAct(state, i))
  // Blinds posted by short stacks can leave nobody (or nobody facing a bet) to act: run the board out.
  const actors = state.inHand.map((_, i) => i).filter(i => canAct(state, i))
  if (actors.length === 0 || (actors.length === 1 && state.bets[actors[0]] >= state.currentBet)) {
    while (!state.between)
      nextStreet(state)
  }
  return true
}

/**
 * Donne au joueur une paire et pose les deux cartes du même rang au flop. Les trois
 * autres cartes du tableau ont des rangs différents et des couleurs différentes :
 * personne ne peut faire un carré plus haut ni une quinte flush.
 */
function rigHand(state: PokerState, rng: Rng) {
  const rank = 11 + Math.floor(rng() * 4)
  const card = (suit: number, r: number) => suit * 13 + r - 2
  const [a, b, c, d] = [0, 1, 2, 3].map(suit => card(suit, rank))
  const deck = shuffleDeck(rng).filter(x => rankOf(x) !== rank)
  const kickers: PokerCard[] = []
  for (let suit = 0; suit < 3; suit++) {
    const i = deck.findIndex(x => suitOf(x) === suit && kickers.every(k => rankOf(k) !== rankOf(x)))
    kickers.push(...deck.splice(i, 1))
  }
  state.hole = state.inHand.map((alive, i) => {
    if (i === 0)
      return [a, b]
    return alive
      ? [
          deck.pop() as number,
          deck.pop() as number,
        ]
      : []
  })
  // Le tableau se tire par la fin du paquet : flop, turn, river.
  state.deck = [
    ...deck,
    kickers[2],
    kickers[1],
    kickers[0],
    d,
    c,
  ]
}

function canAct(state: PokerState, i: number): boolean {
  return state.inHand[i] && !state.folded[i] && !state.allIn[i]
}

export function toCall(state: PokerState, p: number): number {
  return Math.min(state.stacks[p], state.currentBet - state.bets[p])
}

export function totalPot(state: PokerState): number {
  return state.totals.reduce((s, t) => s + t, 0)
}

export interface LegalActions {
  canCheck: boolean
  call: number
  /** Mise totale minimale d'une relance, ou 0 si impossible. */
  minRaiseTo: number
  maxTo: number
}

export function legalActions(state: PokerState, p: number): LegalActions {
  const call = toCall(state, p)
  const maxTo = state.bets[p] + state.stacks[p]
  const minTo = state.currentBet + state.minRaise
  return {
    canCheck: call === 0,
    call,
    minRaiseTo: maxTo > state.currentBet
      ? Math.min(minTo, maxTo)
      : 0,
    maxTo,
  }
}

function activeCount(state: PokerState): number {
  return state.folded.filter(f => !f).length
}

function roundDone(state: PokerState): boolean {
  return state.inHand.every((_, i) => !canAct(state, i) || (state.acted[i] && state.bets[i] === state.currentBet))
}

function nextStreet(state: PokerState) {
  state.bets = Array.from<number>({ length: POKER_SEATS }).fill(0)
  state.acted = Array.from<boolean>({ length: POKER_SEATS }).fill(false)
  state.currentBet = 0
  state.minRaise = blindsFor(state.buyIn).big
  const order: PokerStreet[] = [
    'pre',
    'flop',
    'turn',
    'river',
    'showdown',
  ]
  state.street = order[order.indexOf(state.street) + 1]
  if (state.street === 'flop')
    state.board.push(state.deck.pop() as number, state.deck.pop() as number, state.deck.pop() as number)
  else if (state.street === 'turn' || state.street === 'river')
    state.board.push(state.deck.pop() as number)
  if (state.street === 'showdown') {
    showdown(state)
    return
  }
  const first = nextSeat(state, state.dealer, i => canAct(state, i))
  const contenders = state.inHand.filter((_, i) => canAct(state, i)).length
  if (contenders <= 1) {
    nextStreet(state)
    return
  }
  state.turn = first
}

function endHand(state: PokerState, net: number[], rows: PokerShowdownRow[] | null, winners: number[]) {
  state.result = {
    net,
    showdown: rows,
    winners,
  }
  state.between = true
  state.street = 'showdown'
  if (state.stacks[0] <= 0)
    state.over = 'bust'
  else if (state.stacks.slice(1).every(s => s <= 0))
    state.over = 'alone'
}

function award(state: PokerState, pot: Pot, winners: number[], gained: number[]) {
  const share = Math.floor(pot.amount / winners.length)
  let extra = pot.amount - share * winners.length
  const ordered = [...winners].sort((a, b) => ((a - state.dealer + POKER_SEATS - 1) % POKER_SEATS) - ((b - state.dealer + POKER_SEATS - 1) % POKER_SEATS))
  for (const w of ordered) {
    const bonus = extra > 0
      ? 1
      : 0
    extra -= bonus
    gained[w] += share + bonus
    state.stacks[w] += share + bonus
  }
}

function foldWin(state: PokerState) {
  const winner = state.folded.findIndex(f => !f)
  const pot = totalPot(state)
  const gained = Array.from<number>({ length: POKER_SEATS }).fill(0)
  award(state, {
    amount: pot,
    eligible: [winner],
  }, [winner], gained)
  endHand(state, gained.map((g, i) => g - state.totals[i]), null, [winner])
}

function showdown(state: PokerState) {
  const pots = buildPots(state.totals, state.folded)
  state.pots = pots
  const ranks = state.hole.map((h, i) => (state.inHand[i] && !state.folded[i])
    ? bestHand([
        ...h,
        ...state.board,
      ])
    : null)
  const gained = Array.from<number>({ length: POKER_SEATS }).fill(0)
  const allWinners = new Set<number>()
  for (const pot of pots) {
    const best = Math.max(...pot.eligible.map(i => ranks[i]!.score))
    const winners = pot.eligible.filter(i => ranks[i]!.score === best)
    winners.forEach(w => allWinners.add(w))
    award(state, pot, winners, gained)
  }
  const rows: PokerShowdownRow[] = []
  ranks.forEach((r, i) => {
    if (r) {
      rows.push({
        player: i,
        category: r.category,
        cards: r.cards,
        won: gained[i],
      })
    }
  })
  endHand(state, gained.map((g, i) => g - state.totals[i]), rows, [...allWinners])
}

/** Applique l'action du joueur dont c'est le tour. */
export function act(state: PokerState, action: PokerAction, bluff = false): boolean {
  const p = state.turn
  if (state.between || !canAct(state, p))
    return false
  const legal = legalActions(state, p)
  let amount = 0
  switch (action.kind) {
    case 'fold':
      state.folded[p] = true
      break
    case 'check':
      if (!legal.canCheck)
        return false
      break
    case 'call':
      amount = legal.call
      post(state, p, amount)
      break
    case 'allin':
    case 'raise': {
      const to = action.kind === 'allin'
        ? legal.maxTo
        : Math.min(action.to ?? 0, legal.maxTo)
      if (to <= state.currentBet) {
        // tapis trop court pour relancer : équivaut à suivre
        amount = legal.call
        post(state, p, amount)
        action = {
          kind: state.stacks[p] === 0
            ? 'allin'
            : 'call',
        }
        break
      }
      if (action.kind === 'raise' && to < legal.minRaiseTo)
        return false
      amount = to - state.bets[p]
      const raiseBy = to - state.currentBet
      post(state, p, amount)
      if (raiseBy >= state.minRaise) {
        state.minRaise = raiseBy
        state.acted = state.acted.map(() => false)
      }
      state.currentBet = Math.max(state.currentBet, to)
      if (state.stacks[p] === 0)
        action = { kind: 'allin' }
      break
    }
  }
  state.acted[p] = true
  state.lastAction[p] = { kind: action.kind, amount, bluff }
  if (activeCount(state) === 1) {
    foldWin(state)
    return true
  }
  if (roundDone(state)) {
    nextStreet(state)
    return true
  }
  state.turn = nextSeat(state, p, i => canAct(state, i))
  return true
}

/** Le joueur quitte la table : son tapis rentre, la main en cours est perdue. */
export function quitTable(state: PokerState) {
  if (!state.between && state.inHand[0] && !state.folded[0]) {
    state.folded[0] = true
    if (activeCount(state) === 1)
      foldWin(state)
  }
  state.over = 'quit'
}

/* ------------------------------------------------------------------ IA */

const AGGRO: Record<CasinoStyle, number> = {
  serre: 0.7,
  agressif: 1.4,
  bluffeur: 1.1,
  joueur: 0.8,
}
const BLUFF: Record<CasinoStyle, number> = {
  serre: 0.03,
  agressif: 0.1,
  bluffeur: 0.24,
  joueur: 0.05,
}
const LOOSE: Record<CasinoStyle, number> = {
  serre: -0.06,
  agressif: 0,
  bluffeur: 0,
  joueur: 0.1,
}

/** Force préflop, 0 à 1. */
export function preflopStrength(h: readonly PokerCard[]): number {
  const [a, b] = [
    rankOf(h[0]),
    rankOf(h[1]),
  ]
  const hi = Math.max(a, b)
  const lo = Math.min(a, b)
  if (a === b)
    return 0.5 + (a - 2) / 12 * 0.5
  let s = (hi - 2) / 12 * 0.42 + (lo - 2) / 12 * 0.2
  if (suitOf(h[0]) === suitOf(h[1]))
    s += 0.06
  if (hi - lo <= 2)
    s += 0.05
  return Math.min(s, 0.78)
}

const CATEGORY_STRENGTH: Record<HandCategory, number> = {
  highCard: 0.15,
  pair: 0.38,
  twoPair: 0.65,
  trips: 0.75,
  straight: 0.82,
  flush: 0.87,
  fullHouse: 0.93,
  quads: 0.98,
  straightFlush: 1,
}

/** Force d'une main avec le tableau, 0 à 1 (tirages couleur / quinte comptés). */
export function postflopStrength(hole: readonly PokerCard[], board: readonly PokerCard[]): number {
  const best = bestHand([
    ...hole,
    ...board,
  ])
  let s = CATEGORY_STRENGTH[best.category]
  if (best.category === 'pair') {
    const top = Math.max(...board.map(rankOf))
    const pairRank = rankOf(best.cards.find(c => best.cards.filter(d => rankOf(d) === rankOf(c)).length === 2) as number)
    const usesHole = hole.some(c => rankOf(c) === pairRank)
    if (usesHole) {
      s = pairRank >= top
        ? 0.52
        : 0.42
    }
    else {
      s = 0.3
    }
  }
  if (board.length < 5 && best.category !== 'flush' && best.category !== 'straight' && best.category !== 'fullHouse') {
    const all = [
      ...hole,
      ...board,
    ]
    const suits = [0, 1, 2, 3].map(x => all.filter(c => suitOf(c) === x).length)
    if (Math.max(...suits) === 4)
      s += 0.14
    const ranks = [
      ...new Set(all.map(rankOf)),
    ].sort((a, b) => a - b)
    for (let i = 0; i + 3 < ranks.length; i++) {
      if (ranks[i + 3] - ranks[i] === 3)
        s += 0.08
    }
  }
  return Math.min(s, 1)
}

export interface AiDecision {
  action: PokerAction
  bluff: boolean
  /** Force perçue, 0 à 1 (sert aux répliques). */
  strength: number
}

export function aiDecide(state: PokerState, p: number, rng: Rng = Math.random): AiDecision {
  const style = styleOfSeat(state, p)
  const legal = legalActions(state, p)
  const pot = totalPot(state)
  const strength = state.board.length
    ? postflopStrength(state.hole[p], state.board)
    : preflopStrength(state.hole[p])
  const odds = legal.call / (pot + legal.call || 1)
  const bluff = rng() < BLUFF[style] * (state.board.length >= 3
    ? 1
    : 0.6)
  const pressure = state.currentBet / Math.max(1, state.buyIn / 10)
  const eff = strength + LOOSE[style] + (rng() - 0.5) * 0.14
  const raiseTo = (frac: number) => {
    const target = state.currentBet + Math.max(state.minRaise, Math.round(pot * frac * AGGRO[style]))
    return Math.max(legal.minRaiseTo, Math.min(target, legal.maxTo))
  }
  const raiseOrAll = (frac: number): PokerAction => {
    const to = raiseTo(frac)
    return to >= legal.maxTo
      ? { kind: 'allin' }
      : { kind: 'raise', to }
  }
  const canRaise = legal.minRaiseTo > 0

  if (legal.canCheck) {
    if (canRaise && eff > 0.62 / AGGRO[style] && rng() < 0.8) {
      return {
        action: raiseOrAll(0.6),
        bluff: false,
        strength,
      }
    }
    if (canRaise && bluff) {
      return {
        action: raiseOrAll(0.55),
        bluff: true,
        strength,
      }
    }
    return {
      action: { kind: 'check' },
      bluff: false,
      strength,
    }
  }
  if (canRaise && eff > 0.78 && rng() < 0.55 * AGGRO[style]) {
    return {
      action: raiseOrAll(0.8),
      bluff: false,
      strength,
    }
  }
  if (canRaise && bluff && pressure < 3) {
    return {
      action: raiseOrAll(0.9),
      bluff: true,
      strength,
    }
  }
  if (eff > odds + 0.12 || (legal.call <= state.buyIn / 40 && eff > 0.2)) {
    return {
      action: legal.call >= legal.maxTo - state.bets[p]
        ? { kind: 'allin' }
        : { kind: 'call' },
      bluff: false,
      strength,
    }
  }
  return {
    action: { kind: 'fold' },
    bluff: false,
    strength,
  }
}

export type PokerAdviceReason = 'strongRaise' | 'checkFree' | 'bluffFree' | 'callOdds' | 'callCheap' | 'foldWeak'

export interface PokerAdvice {
  action: PokerAction
  reason: PokerAdviceReason
  /** Force estimée de la main, en pour cent. */
  strength: number
  /** Part du pot à payer pour suivre, en pour cent (cote). */
  odds: number
}

/** Conseil sans hasard : jouer fort, checker gratuitement, suivre si la cote le permet, sinon se coucher. */
export function advisePoker(state: PokerState, p = 0): PokerAdvice {
  const legal = legalActions(state, p)
  const pot = totalPot(state)
  const strength = state.board.length
    ? postflopStrength(state.hole[p], state.board)
    : preflopStrength(state.hole[p])
  const odds = legal.call / (pot + legal.call || 1)
  const pct = {
    strength: Math.round(strength * 100),
    odds: Math.round(odds * 100),
  }
  const raiseTo = Math.min(legal.maxTo, Math.max(legal.minRaiseTo, state.currentBet + Math.round(pot * 0.6)))
  const canRaise = legal.minRaiseTo > 0
  if (legal.canCheck) {
    if (canRaise && strength > 0.62) {
      return {
        action: { kind: 'raise', to: raiseTo },
        reason: 'strongRaise',
        ...pct,
      }
    }
    return {
      action: { kind: 'check' },
      reason: 'checkFree',
      ...pct,
    }
  }
  if (canRaise && strength > 0.78) {
    return {
      action: { kind: 'raise', to: raiseTo },
      reason: 'strongRaise',
      ...pct,
    }
  }
  if (strength > odds + 0.12) {
    return {
      action: { kind: 'call' },
      reason: 'callOdds',
      ...pct,
    }
  }
  if (legal.call <= state.buyIn / 40 && strength > 0.2) {
    return {
      action: { kind: 'call' },
      reason: 'callCheap',
      ...pct,
    }
  }
  return {
    action: { kind: 'fold' },
    reason: 'foldWeak',
    ...pct,
  }
}
