import type { BjOutcome, Card } from '~/utils/casino/blackjack'
import type { CasinoBoxTier, CasinoCurrency } from '~/utils/casino/economy'
import type { Bets, Pocket } from '~/utils/casino/roulette'
import type { SlotSymbol } from '~/utils/casino/slots'
import { defineStore } from 'pinia'
import {
  BJ_MAX_STAKE,
  BJ_MIN_STAKE,
  bjPayout,
  dealerPlay,
  drawCard,
  handValue,
  isBust,
  isNatural,
  settle,
} from '~/utils/casino/blackjack'
import {
  BOX_CAPS,
  BOX_DAY_CAP,
  BOX_PRICES,
  chipsFor,
  chipsToDollarsLeft,
  dollarsForChips,
} from '~/utils/casino/economy'
import { ROULETTE_MAX_ROUND, roulettePayout, spinPocket, totalBet } from '~/utils/casino/roulette'
import { SLOT_MAX_STAKE, SLOT_MIN_STAKE, slotPayout, spinReels } from '~/utils/casino/slots'
import { dayKey } from '~/utils/dayKey'

export interface BlackjackHand {
  stake: number
  player: Card[]
  dealer: Card[]
  doubled: boolean
  /** `player` : la main est en cours ; `done` : résultat connu. */
  phase: 'player' | 'done'
  outcome?: BjOutcome
  payout?: number
}

export interface RouletteResult { pocket: Pocket, bet: number, payout: number }
export interface SlotResult { reels: [SlotSymbol, SlotSymbol, SlotSymbol], stake: number, payout: number }

/**
 * Casino de Paume : un jeton unique, un guichet de change et trois jeux de pur hasard.
 * Les résultats sont tirés et enregistrés avant toute animation ; la main de blackjack
 * en cours survit à un rechargement.
 */
export const useCasinoStore = defineStore('casino', () => {
  const game = useGameStore()
  const wild = useWildLevelStore()
  const lootBox = useLootBoxStore()

  const chips = ref(0)
  const introSeen = ref(false)
  /** Jour des compteurs quotidiens ci-dessous. */
  const day = ref('')
  const chipsToDollarsUsed = ref(0)
  const boxesBought = ref<Record<CasinoBoxTier, number>>({ normal: 0, rare: 0, epic: 0 })
  const bj = ref<BlackjackHand | null>(null)
  const totalWagered = ref(0)
  const totalWon = ref(0)
  /** Dernier échange fait au guichet : la salle s'ouvre dessus la fois suivante. */
  const lastExchange = ref<{ side: string, qty: number } | null>(null)

  const level = computed(() => wild.highestWildLevel)

  function rollDay(now = Date.now()) {
    const key = dayKey(now)
    if (day.value === key)
      return
    day.value = key
    chipsToDollarsUsed.value = 0
    boxesBought.value = { normal: 0, rare: 0, epic: 0 }
  }

  const boxesToday = computed(() => boxesBought.value.normal + boxesBought.value.rare + boxesBought.value.epic)
  const dollarCapLeft = computed(() => chipsToDollarsLeft(chipsToDollarsUsed.value))

  /** Jetons obtenus pour `amount` unités d'une monnaie (aperçu du guichet). */
  function previewChips(currency: CasinoCurrency, amount: number, now = Date.now()) {
    return chipsFor(currency, amount, level.value, dayKey(now))
  }

  function owned(currency: CasinoCurrency): number {
    if (currency === 'shlagidiamond')
      return game.shlagidiamond
    if (currency === 'shlagpur')
      return game.shlagpur
    return game.shlagidolar
  }

  function spend(currency: CasinoCurrency, amount: number) {
    if (currency === 'shlagidiamond')
      game.addShlagidiamond(-amount)
    else if (currency === 'shlagpur')
      game.addShlagpur(-amount)
    else
      game.addShlagidolar(-amount)
  }

  /** Change une monnaie contre des jetons (frais de 5 %). */
  function exchangeIn(currency: CasinoCurrency, amount: number): number {
    rollDay()
    amount = Math.floor(amount)
    if (amount <= 0 || amount > owned(currency))
      return 0
    const got = previewChips(currency, amount)
    if (got <= 0)
      return 0
    spend(currency, amount)
    chips.value += got
    lastExchange.value = { side: currency, qty: amount }
    return got
  }

  /** Rend des jetons en dollars (85 %, plafond quotidien). */
  function exchangeOut(count: number): { chips: number, dollars: number } {
    rollDay()
    count = Math.min(Math.floor(count), chips.value, dollarCapLeft.value)
    if (count <= 0)
      return { chips: 0, dollars: 0 }
    const dollars = dollarsForChips(count, level.value)
    chips.value -= count
    chipsToDollarsUsed.value += count
    game.addShlagidolar(dollars)
    lastExchange.value = { side: 'chips', qty: count }
    return { chips: count, dollars }
  }

  function boxLeft(tier: CasinoBoxTier): number {
    rollDay()
    return Math.max(0, Math.min(BOX_CAPS[tier] - boxesBought.value[tier], BOX_DAY_CAP - boxesToday.value))
  }

  function buyBox(tier: CasinoBoxTier): boolean {
    if (boxLeft(tier) <= 0 || chips.value < BOX_PRICES[tier])
      return false
    chips.value -= BOX_PRICES[tier]
    boxesBought.value[tier] += 1
    lootBox.grant(tier, 'casino')
    return true
  }

  function stakeOk(stake: number, min: number, max: number) {
    return Number.isInteger(stake) && stake >= min && stake <= max && stake <= chips.value
  }

  function playRoulette(bets: Bets, rng?: () => number): RouletteResult | null {
    const bet = totalBet(bets)
    if (bet < 1 || bet > ROULETTE_MAX_ROUND || bet > chips.value)
      return null
    const pocket = spinPocket(rng)
    const payout = roulettePayout(bets, pocket)
    chips.value += payout - bet
    totalWagered.value += bet
    totalWon.value += payout
    return { pocket, bet, payout }
  }

  function playSlots(stake: number, rng?: () => number): SlotResult | null {
    if (!stakeOk(stake, SLOT_MIN_STAKE, SLOT_MAX_STAKE))
      return null
    const reels = spinReels(rng)
    const payout = slotPayout(reels, stake)
    chips.value += payout - stake
    totalWagered.value += stake
    totalWon.value += payout
    return { reels, stake, payout }
  }

  function finishHand(hand: BlackjackHand) {
    hand.outcome = settle(hand.player, hand.dealer)
    hand.payout = bjPayout(hand.outcome, hand.stake)
    hand.phase = 'done'
    chips.value += hand.payout
    totalWon.value += hand.payout
  }

  /** Distribue une main : le croupier montre une carte, la seconde est tirée mais cachée. */
  function bjDeal(stake: number, rng?: () => number): BlackjackHand | null {
    if (bj.value && bj.value.phase === 'player')
      return null
    if (!stakeOk(stake, BJ_MIN_STAKE, BJ_MAX_STAKE))
      return null
    chips.value -= stake
    totalWagered.value += stake
    const hand: BlackjackHand = {
      stake,
      player: [
        drawCard(rng),
        drawCard(rng),
      ],
      dealer: [
        drawCard(rng),
        drawCard(rng),
      ],
      doubled: false,
      phase: 'player',
    }
    bj.value = hand
    if (isNatural(hand.player) || isNatural(hand.dealer))
      finishHand(bj.value)
    return bj.value
  }

  function bjHit(rng?: () => number) {
    const hand = bj.value
    if (!hand || hand.phase !== 'player')
      return
    hand.player.push(drawCard(rng))
    const t = handValue(hand.player).total
    if (isBust(hand.player))
      finishHand(hand)
    else if (t === 21)
      bjStand(rng)
  }

  function bjStand(rng?: () => number) {
    const hand = bj.value
    if (!hand || hand.phase !== 'player')
      return
    hand.dealer = dealerPlay(hand.dealer, rng)
    finishHand(hand)
  }

  /** Doubler : une seule carte, mise doublée. */
  function bjDouble(rng?: () => number): boolean {
    const hand = bj.value
    if (!hand || hand.phase !== 'player' || hand.player.length !== 2 || chips.value < hand.stake)
      return false
    chips.value -= hand.stake
    totalWagered.value += hand.stake
    hand.stake *= 2
    hand.doubled = true
    hand.player.push(drawCard(rng))
    if (isBust(hand.player))
      finishHand(hand)
    else
      bjStand(rng)
    return true
  }

  function markIntroSeen() {
    introSeen.value = true
  }

  function reset() {
    chips.value = 0
    introSeen.value = false
    day.value = ''
    chipsToDollarsUsed.value = 0
    boxesBought.value = { normal: 0, rare: 0, epic: 0 }
    bj.value = null
    totalWagered.value = 0
    totalWon.value = 0
    lastExchange.value = null
  }

  return {
    chips,
    introSeen,
    day,
    chipsToDollarsUsed,
    boxesBought,
    bj,
    totalWagered,
    totalWon,
    lastExchange,
    level,
    boxesToday,
    dollarCapLeft,
    previewChips,
    owned,
    exchangeIn,
    exchangeOut,
    boxLeft,
    buyBox,
    playRoulette,
    playSlots,
    bjDeal,
    bjHit,
    bjStand,
    bjDouble,
    rollDay,
    markIntroSeen,
    reset,
  }
}, {
  persist: {
    pick: [
      'chips',
      'introSeen',
      'day',
      'chipsToDollarsUsed',
      'boxesBought',
      'bj',
      'totalWagered',
      'totalWon',
      'lastExchange',
    ],
  },
})
