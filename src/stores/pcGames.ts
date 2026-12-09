import type { PcGameId, PcGameLevel } from '~/data/pc/games'
import type { EtronEvent } from '~/utils/etronCoin'
import type { MinesLevel } from '~/utils/minesweeper'
import { defineStore } from 'pinia'
import { boxesFor, pcGames } from '~/data/pc/games'
import { notifyAchievement } from '~/stores/achievements'
import { useLootBoxStore } from '~/stores/lootBox'
import { dayKey } from '~/utils/dayKey'
import {
  ETRC_HISTORY,
  ETRC_LAUNCH_PRICE,
  ETRC_MAX_CATCH_UP_STEPS,
  ETRC_STEP_MS,
  nextPrice,
  proceedsFor,
  tokensFor,
} from '~/utils/etronCoin'
import { minesLevelNumber } from '~/utils/minesweeper'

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

/**
 * Games of the cybercafé computer: the loot boxes they pay (once a day per
 * level), the "Démineur de bouses" best times and the Étron Coin wallet (a market that
 * moves even while the player is away, and the tokens the player holds).
 */
export const usePcGamesStore = defineStore('pcGames', () => {
  const game = useGameStore()

  /* ---------- Games and their loot boxes ---------- */

  /**
   * Day of the last reward of each level of each game (`game:level`): one
   * reward a day per level, so a level cannot be farmed. Playing again is
   * free, it just pays nothing until tomorrow.
   */
  const rewardDay = ref<Record<string, string>>({})
  /** Games won, by game. */
  const wins = ref<Partial<Record<PcGameId, number>>>({})
  /** Best time of each minesweeper level, in seconds. */
  const minesBest = ref<Partial<Record<MinesLevel, number>>>({})

  const rewardKey = (id: PcGameId, level: PcGameLevel) => `${id}:${level}`

  /** Whether a level can still pay its reward today. */
  function rewardAvailable(id: PcGameId, level: PcGameLevel, now = Date.now()): boolean {
    return rewardDay.value[rewardKey(id, level)] !== dayKey(now)
  }

  /**
   * Record a won game and pay its boxes, once a day per level.
   *
   * @returns The ids of the boxes given: empty when the level already paid today.
   */
  function winGame(id: PcGameId, level: PcGameLevel, now = Date.now()): string[] {
    wins.value[id] = (wins.value[id] ?? 0) + 1
    notifyAchievement({ type: 'minigame-win' })
    if (!rewardAvailable(id, level, now))
      return []
    rewardDay.value[rewardKey(id, level)] = dayKey(now)
    const lootBox = useLootBoxStore()
    return Array.from({
      length: boxesFor(id, level),
    }, () => lootBox.grant(pcGames[id].tier, 'bar'))
      .filter((box): box is string => box !== null)
  }

  /** Record a won minesweeper and pay its boxes. */
  function winMines(level: MinesLevel, seconds: number): { boxes: string[], record: boolean } {
    const best = minesBest.value[level]
    const record = best === undefined || seconds < best
    if (record)
      minesBest.value[level] = seconds
    return {
      boxes: winGame('mines', minesLevelNumber(level)),
      record,
    }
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
    rewardDay.value = {}
    wins.value = {}
    etronPrice.value = ETRC_LAUNCH_PRICE
    etronAt.value = 0
    etronHistory.value = []
    etronPosts.value = []
    etronTokens.value = 0
    etronInvested.value = 0
  }

  return {
    minesBest,
    rewardDay,
    wins,
    rewardAvailable,
    winGame,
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
      'rewardDay',
      'wins',
      'etronPrice',
      'etronAt',
      'etronHistory',
      'etronPosts',
      'etronTokens',
      'etronInvested',
    ],
  },
})
