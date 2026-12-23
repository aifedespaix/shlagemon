import type { LootTierId } from '~/type/lootbox'
import type { ClubLevel, ClubRank, ClubSummary, ClubTrack } from '~/utils/rhythm'
import { defineStore } from 'pinia'
import { notifyAchievement } from '~/stores/achievements'
import { dayKey } from '~/utils/dayKey'
import { CLUB_RANKS, clubTip, rankAtLeast } from '~/utils/rhythm'

export interface ClubRecord {
  rank: ClubRank
  score: number
  fullCombo: boolean
}

export interface ClubReward {
  tip: number
  /** Boîte offerte (une par jour et par difficulté, à partir du rang A). */
  box: LootTierId | null
  /** Le morceau vient d'entrer dans Splotireichy. */
  vinyl: boolean
  newRecord: boolean
}

const BOX_BY_LEVEL: Record<ClubLevel, LootTierId> = { easy: 'normal', normal: 'rare', hard: 'epic' }

/** Records et réglages de la boîte de nuit. `records` est borné : un par morceau et difficulté. */
export const useNightclubStore = defineStore('nightclub', () => {
  const level = ref<ClubLevel>('easy')
  const trackId = ref('caca-groove')
  /** Décalage de calage (ms) : positif si le son arrive en retard (Bluetooth). */
  const offsetMs = ref(0)
  const records = ref<Record<string, ClubRecord>>({})
  const day = ref('')
  const dancesToday = ref(0)

  function record(track: string, lvl: ClubLevel): ClubRecord | undefined {
    return records.value[`${track}:${lvl}`]
  }

  function paidToday(now = Date.now()): number {
    return day.value === dayKey(now)
      ? dancesToday.value
      : 0
  }

  /** Enregistre une danse terminée et verse les récompenses. */
  function finish(track: ClubTrack, lvl: ClubLevel, summary: ClubSummary, drunkLevel: number, now = Date.now()): ClubReward {
    const bar = useBarStore()
    const paid = paidToday(now)
    const winValue = bar.roundPrice / 5
    const tip = clubTip(winValue, summary.rank, lvl, drunkLevel, paid)
    day.value = dayKey(now)
    dancesToday.value = paid + 1
    if (tip > 0)
      useGameStore().addShlagidolar(tip, { source: 'nightclub' })

    const key = `${track.id}:${lvl}`
    const old = records.value[key]
    const newRecord = !old || summary.score > old.score
    records.value[key] = {
      rank: old && CLUB_RANKS.indexOf(old.rank) > CLUB_RANKS.indexOf(summary.rank)
        ? old.rank
        : summary.rank,
      score: Math.max(old?.score ?? 0, summary.score),
      fullCombo: !!old?.fullCombo || summary.fullCombo,
    }

    let box: LootTierId | null = null
    if (rankAtLeast(summary.rank, 'A') && useLootBoxStore().grantDaily(BOX_BY_LEVEL[lvl], 'nightclub', `nightclub:${lvl}`, now))
      box = BOX_BY_LEVEL[lvl]

    let vinyl = false
    if (rankAtLeast(summary.rank, 'B')) {
      const music = useMusicLibraryStore()
      vinyl = !music.history.some(h => h.id === `club/${track.id}`)
      music.hear(track.url)
    }
    notifyAchievement({ type: 'tally', key: 'dance' })
    return { tip, box, vinyl, newRecord }
  }

  function reset() {
    level.value = 'easy'
    trackId.value = 'caca-groove'
    offsetMs.value = 0
    records.value = {}
    day.value = ''
    dancesToday.value = 0
  }

  return {
    level,
    trackId,
    offsetMs,
    records,
    day,
    dancesToday,
    record,
    paidToday,
    finish,
    reset,
  }
}, {
  persist: true,
})
