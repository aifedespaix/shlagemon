import type { BjOutcome, Card } from '~/utils/casino/blackjack'
import type { CasinoBoxTier, CasinoCurrency } from '~/utils/casino/economy'
import type { PokerState } from '~/utils/casino/pokerGame'
import type { Bets, Pocket } from '~/utils/casino/roulette'
import type { SlotSymbol } from '~/utils/casino/slots'
import type { TarotState } from '~/utils/casino/tarotGame'
import { defineStore } from 'pinia'
import { questSeries } from '~/data/questSeries'
import { notifyAchievement } from '~/stores/achievements'
import { useAppeauStore } from '~/stores/appeau'
import { useQuestsStore } from '~/stores/quests'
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
import { drawOpponents } from '~/utils/casino/opponents'
import { POKER_BUY_INS } from '~/utils/casino/poker'
import { newPokerGame } from '~/utils/casino/pokerGame'
import { ROULETTE_MAX_ROUND, roulettePayout, spinPocket, totalBet } from '~/utils/casino/roulette'
import { SLOT_MAX_STAKE, SLOT_MIN_STAKE, slotPayout, spinReels } from '~/utils/casino/slots'
import { TAROT_DEPOSIT_MULT, TAROT_STAKES } from '~/utils/casino/tarot'
import { newTarotGame } from '~/utils/casino/tarotGame'
import { dayKey } from '~/utils/dayKey'

/** Tant de parties perdues pendant la quête, et la suivante est offerte. */
const POKER_LOSSES_BEFORE_FREE_WIN = 2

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
/** Une partie perdue compte pour les succès et quêtes secrets. */
function noteOutcome(stake: number, payout: number) {
  if (payout < stake)
    notifyAchievement({ type: 'tally', key: 'casinoloss' })
}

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

  /** Tarot et poker : le dépôt est retiré au départ, l'état survit à un rechargement. */
  const tarot = ref<TarotState | null>(null)
  const tarotPaid = ref(false)
  const poker = ref<PokerState | null>(null)
  const pokerPaid = ref(false)
  /** Parties de poker perdues d'affilée pendant qu'une quête en demande une gagnée. */
  const pokerLosses = ref(0)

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
      game.addShlagidolar(-amount, { source: 'casino' })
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
    game.addShlagidolar(dollars, { source: 'casino' })
    lastExchange.value = { side: 'chips', qty: count }
    return { chips: count, dollars }
  }

  /** Jetons offerts (loot boxes). */
  function addChips(count: number) {
    if (count > 0)
      chips.value += Math.floor(count)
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
    useStatsStore().recordCasino('roulette', bet, payout)
    noteOutcome(bet, payout)
    return { pocket, bet, payout }
  }

  function playSlots(stake: number, rng?: () => number): SlotResult | null {
    if (!stakeOk(stake, SLOT_MIN_STAKE, SLOT_MAX_STAKE))
      return null
    const reels = spinReels(rng)
    const payout = slotPayout(reels, stake)
    if (reels.every(r => r === reels[0]))
      notifyAchievement({ type: 'tally', key: 'jackpot' })
    chips.value += payout - stake
    totalWagered.value += stake
    totalWon.value += payout
    useStatsStore().recordCasino('slots', stake, payout)
    noteOutcome(stake, payout)
    return { reels, stake, payout }
  }

  function finishHand(hand: BlackjackHand) {
    hand.outcome = settle(hand.player, hand.dealer)
    hand.payout = bjPayout(hand.outcome, hand.stake)
    hand.phase = 'done'
    // Toute main finie compte pour la quête ; le succès, lui, veut un naturel.
    notifyAchievement({ type: 'tally', key: 'bjhand' })
    useQuestsStore().trackDaily({ kind: 'blackjack' })
    if (hand.payout > hand.stake)
      notifyAchievement({ type: 'tally', key: 'bjwin' })
    if (hand.outcome === 'blackjack')
      notifyAchievement({ type: 'tally', key: 'blackjack' })
    chips.value += hand.payout
    totalWon.value += hand.payout
    useStatsStore().recordCasino('blackjack', hand.stake, hand.payout)
    noteOutcome(hand.stake, hand.payout)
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

  /** Une partie de tarot ou de poker est en cours (non terminée). */
  const tarotLive = computed(() => !!tarot.value && !tarotPaid.value)
  const pokerLive = computed(() => !!poker.value && !pokerPaid.value)

  function tarotStart(stake: number, opponents?: string[], rng?: () => number): boolean {
    if (tarotLive.value || !stakeOk(stake, TAROT_STAKES[0], Math.floor(chips.value / TAROT_DEPOSIT_MULT)))
      return false
    chips.value -= stake * TAROT_DEPOSIT_MULT
    totalWagered.value += stake * TAROT_DEPOSIT_MULT
    useStatsStore().recordCasino('tarot', stake * TAROT_DEPOSIT_MULT, 0)
    tarot.value = newTarotGame(stake, opponents ?? drawOpponents(4, rng), rng)
    tarotPaid.value = false
    return true
  }

  /** Exécute une action sur la partie ; à la fin de la donne, rend le dépôt plus le résultat. */
  function tarotRun<T>(fn: (s: TarotState) => T): T | undefined {
    const s = tarot.value
    if (!s || tarotPaid.value)
      return undefined
    const out = fn(s)
    if (s.phase === 'done' && s.result) {
      const back = Math.max(0, s.deposit + s.result.chips)
      chips.value += back
      totalWon.value += back
      useStatsStore().recordCasino('tarot', 0, back)
      tarotPaid.value = true
      if (s.result.chips > 0)
        notifyAchievement({ type: 'tally', key: 'tarot' })
      noteOutcome(s.deposit, back)
    }
    return out
  }

  /** Ferme la table (donne finie) ou abandonne en perdant le dépôt. */
  function tarotLeave() {
    tarot.value = null
    tarotPaid.value = false
  }

  /** Une quête attend une partie de poker gagnée (épreuve d'appeau ou série de Balkanusse). */
  const pokerQuest = computed(() => {
    const appeau = useAppeauStore()
    if (appeau.currentStep?.counter === 'poker' && appeau.baseline !== null)
      return true
    const series = questSeries.find(s => s.steps.some(step => step.stat === 'poker'))
    if (!series)
      return false
    const { done } = useQuestsStore()
    const i = series.steps.findIndex(step => step.stat === 'poker')
    return !done[series.steps[i].id] && (i === 0 || !!done[series.steps[i - 1].id])
  })
  /** La prochaine table est gagnée d'avance. */
  const pokerFreeWin = computed(() => pokerQuest.value && pokerLosses.value >= POKER_LOSSES_BEFORE_FREE_WIN)

  function pokerStart(buyIn: number, opponents?: string[], rng?: () => number): boolean {
    if (pokerLive.value || !stakeOk(buyIn, POKER_BUY_INS[0], chips.value))
      return false
    chips.value -= buyIn
    totalWagered.value += buyIn
    useStatsStore().recordCasino('poker', buyIn, 0)
    const table = newPokerGame(buyIn, opponents ?? drawOpponents(4, rng), rng)
    table.rigged = pokerFreeWin.value
    poker.value = table
    pokerPaid.value = false
    return true
  }

  function pokerRun<T>(fn: (s: PokerState) => T): T | undefined {
    const s = poker.value
    if (!s || pokerPaid.value)
      return undefined
    const out = fn(s)
    if (s.over) {
      const back = s.stacks[0]
      chips.value += back
      totalWon.value += back
      useStatsStore().recordCasino('poker', 0, back)
      pokerPaid.value = true
      // Compté avant le succès : la quête peut se valider à cet instant.
      if (back > s.buyIn)
        pokerLosses.value = 0
      else if (pokerQuest.value)
        pokerLosses.value += 1
      if (back > s.buyIn)
        notifyAchievement({ type: 'tally', key: 'poker' })
      noteOutcome(s.buyIn, back)
    }
    return out
  }

  function pokerLeave() {
    poker.value = null
    pokerPaid.value = false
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
    tarot.value = null
    tarotPaid.value = false
    poker.value = null
    pokerPaid.value = false
    pokerLosses.value = 0
    totalWagered.value = 0
    totalWon.value = 0
    lastExchange.value = null
  }

  return {
    chips,
    addChips,
    introSeen,
    day,
    chipsToDollarsUsed,
    boxesBought,
    bj,
    tarot,
    tarotPaid,
    poker,
    pokerPaid,
    pokerLosses,
    pokerQuest,
    pokerFreeWin,
    tarotLive,
    pokerLive,
    tarotStart,
    tarotRun,
    tarotLeave,
    pokerStart,
    pokerRun,
    pokerLeave,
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
      'tarot',
      'tarotPaid',
      'poker',
      'pokerPaid',
      'pokerLosses',
      'totalWagered',
      'totalWon',
      'lastExchange',
    ],
  },
})
