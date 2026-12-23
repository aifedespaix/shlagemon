import type { PcGameId, PcGameLevel } from '~/data/pc/games'
import type { MinesLevel } from '~/utils/minesweeper'
import { defineStore } from 'pinia'
import { boxesFor, PC_GAME_LEVELS, pcGames } from '~/data/pc/games'
import { notifyAchievement } from '~/stores/achievements'
import { useLootBoxStore } from '~/stores/lootBox'
import { useQuestsStore } from '~/stores/quests'
import { dayKey } from '~/utils/dayKey'
import { minesLevelNumber } from '~/utils/minesweeper'

/**
 * Games of the cybercafé computer: the loot boxes they pay (once a day per
 * level) and the "Démineur de bouses" best times. The Étron Coin market has its
 * own store.
 */
export const usePcGamesStore = defineStore('pcGames', () => {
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
    useQuestsStore().trackDaily({ kind: 'pcgame' })
    if (!rewardAvailable(id, level, now))
      return []
    rewardDay.value[rewardKey(id, level)] = dayKey(now)
    const lootBox = useLootBoxStore()
    return Array.from({
      length: boxesFor(id, level),
    }, () => lootBox.grant(pcGames[id].tier, 'bar'))
      .filter((box): box is string => box !== null)
  }

  /** Levels of a game won at least once (a won level keeps its reward day). */
  function levelsWon(id: PcGameId): number {
    return PC_GAME_LEVELS.filter(level => rewardKey(id, level) in rewardDay.value).length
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

  /* ---------- Étron Coin, before the market moved to its own store ---------- */

  /** Shlagidolars put into tokens held before the rework: refunded once. */
  const etronInvested = ref(0)

  function reset() {
    minesBest.value = {}
    rewardDay.value = {}
    wins.value = {}
    etronInvested.value = 0
  }

  return {
    minesBest,
    rewardDay,
    wins,
    rewardAvailable,
    levelsWon,
    winGame,
    winMines,
    etronInvested,
    reset,
  }
}, {
  persist: {
    pick: [
      'minesBest',
      'rewardDay',
      'wins',
      'etronInvested',
    ],
  },
})
