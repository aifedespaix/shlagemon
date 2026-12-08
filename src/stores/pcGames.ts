import type { EtronEvent } from '~/utils/etronCoin'
import type { MinesLevel } from '~/utils/minesweeper'
import { defineStore } from 'pinia'
import { notifyAchievement } from '~/stores/achievements'
import { roundPrice } from '~/utils/barRound'
import {
  ETRC_HISTORY,
  ETRC_LAUNCH_PRICE,
  ETRC_MAX_CATCH_UP_STEPS,
  ETRC_STEP_MS,
  nextPrice,
  proceedsFor,
  tokensFor,
} from '~/utils/etronCoin'
import { MINES_REWARD_ROUNDS } from '~/utils/minesweeper'

/** A price point of the Étron Coin chart. */
export interface EtronPoint {
  readonly at: number
  readonly price: number
}

/** A post of Étron Muscle about his coin. */
export interface EtronPost {
  readonly at: number
  readonly event: EtronEvent
  readonly price: number
  /** Tokens the player lost in a migration. */
  readonly lost?: number
}

/** Posts kept in the feed. */
const MAX_POSTS = 20

/** Local calendar day of a time, as `YYYY-MM-DD`. */
function dayKey(at: number): string {
  const d = new Date(at)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Games of the cybercafé computer: the "Démineur de bouses" (best times and
 * a reward once a day per level) and the Étron Coin wallet (a market that
 * moves even while the player is away, and the tokens the player holds).
 */
export const usePcGamesStore = defineStore('pcGames', () => {
  const game = useGameStore()
  const wildLevel = useWildLevelStore()

  /* ---------- Minesweeper ---------- */

  /** Best time of each level, in seconds. */
  const minesBest = ref<Partial<Record<MinesLevel, number>>>({})
  /** Day of the last reward of each level. */
  const minesRewardDay = ref<Partial<Record<MinesLevel, string>>>({})
  const minesWins = ref(0)

  /** Reward of a level, in Shlagidolars, at the player's progress. */
  function minesReward(level: MinesLevel): number {
    return MINES_REWARD_ROUNDS[level] * roundPrice(wildLevel.highestWildLevel)
  }

  /** Whether the reward of a level can still be won today. */
  function minesRewardAvailable(level: MinesLevel, now = Date.now()): boolean {
    return minesRewardDay.value[level] !== dayKey(now)
  }

  /**
   * Record a won game.
   *
   * @returns The reward paid, 0 when already won today, and whether the time
   * is a new record.
   */
  function winMines(level: MinesLevel, seconds: number): { reward: number, record: boolean } {
    minesWins.value += 1
    notifyAchievement({ type: 'minigame-win' })
    const best = minesBest.value[level]
    const record = best === undefined || seconds < best
    if (record)
      minesBest.value[level] = seconds
    if (!minesRewardAvailable(level))
      return { reward: 0, record }
    const reward = minesReward(level)
    minesRewardDay.value[level] = dayKey(Date.now())
    game.addShlagidolar(reward)
    return { reward, record }
  }

  /* ---------- Étron Coin ---------- */

  const etronPrice = ref(ETRC_LAUNCH_PRICE)
  /** Time of the last price move, 0 before the first visit. */
  const etronAt = ref(0)
  const etronHistory = ref<EtronPoint[]>([])
  const etronPosts = ref<EtronPost[]>([])
  /** Tokens held by the player. */
  const etronTokens = ref(0)
  /** Shlagidolars put into the tokens held, for the gain shown. */
  const etronInvested = ref(0)

  /** Move the market up to now: every step missed while away is played. */
  function syncEtron(now = Date.now()) {
    if (!etronAt.value) {
      // First visit: a quarter of an hour of history, so the chart has a past.
      etronAt.value = now - ETRC_HISTORY * ETRC_STEP_MS
      etronHistory.value = [
        { at: etronAt.value, price: etronPrice.value },
      ]
    }
    const steps = Math.min(ETRC_MAX_CATCH_UP_STEPS, Math.floor((now - etronAt.value) / ETRC_STEP_MS))
    if (steps <= 0)
      return
    const start = Math.max(etronAt.value, now - steps * ETRC_STEP_MS)
    let price = etronPrice.value
    const points: EtronPoint[] = []
    const posts: EtronPost[] = []
    for (let i = 1; i <= steps; i++) {
      const at = start + i * ETRC_STEP_MS
      const step = nextPrice(price)
      price = step.price
      if (step.event === 'migration') {
        posts.push({
          at,
          event: 'migration',
          price,
          ...(etronTokens.value
            ? { lost: etronTokens.value }
            : {}),
        })
        etronTokens.value = 0
        etronInvested.value = 0
      }
      else if (step.event) {
        posts.push({ at, event: step.event, price })
      }
      if (steps - i < ETRC_HISTORY)
        points.push({ at, price })
    }
    etronPrice.value = price
    etronAt.value = start + steps * ETRC_STEP_MS
    etronHistory.value = [
      ...etronHistory.value,
      ...points,
    ].slice(-ETRC_HISTORY)
    if (posts.length) {
      etronPosts.value = [
        ...posts.reverse(),
        ...etronPosts.value,
      ].slice(0, MAX_POSTS)
    }
  }

  /** Value of the tokens held if sold now, after fees. */
  const etronValue = computed(() => proceedsFor(etronTokens.value, etronPrice.value))

  /** Buy tokens for an amount of Shlagidolars. */
  function buyEtron(amount: number): boolean {
    const spend = Math.floor(Math.min(amount, game.shlagidolar))
    if (spend <= 0)
      return false
    syncEtron()
    game.addShlagidolar(-spend)
    etronTokens.value += tokensFor(spend, etronPrice.value)
    etronInvested.value += spend
    return true
  }

  /** Sell every token held. @returns Shlagidolars received. */
  function sellEtron(): number {
    if (!etronTokens.value)
      return 0
    syncEtron()
    const proceeds = proceedsFor(etronTokens.value, etronPrice.value)
    etronTokens.value = 0
    etronInvested.value = 0
    game.addShlagidolar(proceeds)
    return proceeds
  }

  function reset() {
    minesBest.value = {}
    minesRewardDay.value = {}
    minesWins.value = 0
    etronPrice.value = ETRC_LAUNCH_PRICE
    etronAt.value = 0
    etronHistory.value = []
    etronPosts.value = []
    etronTokens.value = 0
    etronInvested.value = 0
  }

  return {
    minesBest,
    minesRewardDay,
    minesWins,
    minesReward,
    minesRewardAvailable,
    winMines,
    etronPrice,
    etronAt,
    etronHistory,
    etronPosts,
    etronTokens,
    etronInvested,
    etronValue,
    syncEtron,
    buyEtron,
    sellEtron,
    reset,
  }
}, {
  persist: {
    pick: [
      'minesBest',
      'minesRewardDay',
      'minesWins',
      'etronPrice',
      'etronAt',
      'etronHistory',
      'etronPosts',
      'etronTokens',
      'etronInvested',
    ],
  },
})
