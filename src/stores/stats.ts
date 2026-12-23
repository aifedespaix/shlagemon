import type { BallId } from '~/data/items/shlageball'
import type { DexShlagemon } from '~/type/shlagemon'
import type { MonRecord } from '~/utils/monRecord'
import { defineStore } from 'pinia'
import { allShlagemons } from '~/data/shlagemons'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { openAction } from '~/utils/notificationActions'

/** Compteurs par espèce adverse (au plus une entrée par espèce). */
export interface SpeciesStat {
  /** Fois où elle t'a mis K.-O. */
  ko?: number
  /** Balls lancées sur elle. */
  balls?: number
}

export interface DexDone {
  /** `null` : Shlagédex déjà complet avant l'arrivée des statistiques. */
  at: number | null
  playSeconds: number | null
}

export type FightOutcome = 'win' | 'lose' | 'draw' | 'capture'

/** Pas de cadence en dessous de ces seuils : trois clics en 0,2 s ne veulent rien dire. */
const MIN_CPS_SECONDS = 3
const MIN_CPS_CLICKS = 10
/** Pas d'écriture chaque seconde pour le temps en principal. */
const MAIN_TICK_SECONDS = 30

/**
 * Statistiques de la partie, enregistrées dès le début. Rien ne grandit avec le
 * temps de jeu : des nombres, et des tables bornées par le nombre d'espèces.
 */
export const useStatsStore = defineStore('stats', () => {
  const initialised = ref(false)
  const dexDone = ref<DexDone | null>(null)
  const species = ref<Record<string, SpeciesStat>>({})
  const balls = ref<Partial<Record<BallId, { thrown: number, caught: number }>>>({})
  const clicks = ref(0)
  const bestCps = ref(0)
  const streak = ref(0)
  const bestStreak = ref(0)
  const missStreak = ref(0)
  const longestMissStreak = ref(0)
  const trainersBeaten = ref(0)
  const dollarsEarned = ref(0)
  const dollarsSpent = ref(0)
  const shinySeen = ref(0)
  const sinceShiny = ref(0)
  const longestDrought = ref(0)
  const bestHit = ref(0)
  const bestHitMon = ref<string | null>(null)

  const isVisible = ref(false)
  const unlocked = computed(() => dexDone.value !== null)

  function open() {
    isVisible.value = true
  }

  /** Le Shlagémon possédé derrière un combattant (copie d'arène, principal rechargé…). */
  function owned(id: string | undefined): DexShlagemon | undefined {
    return id
      ? useShlagedexStore().shlagemons.find(m => m.id === id)
      : undefined
  }

  function bump(mon: DexShlagemon | undefined, patch: MonRecord) {
    if (!mon)
      return
    const record = mon.record ??= {}
    for (const [key, value] of Object.entries(patch) as [keyof MonRecord, number][])
      record[key] = (record[key] ?? 0) + value
  }

  function speciesStat(id: string): SpeciesStat {
    return species.value[id] ??= {}
  }

  function recordFight(playerId: string | undefined, enemy: DexShlagemon, outcome: FightOutcome) {
    bump(owned(playerId), {
      fights: 1,
      ...(outcome === 'win'
        ? { kos: 1 }
        : {}),
      ...(outcome === 'lose'
        ? { downs: 1 }
        : {}),
    })
    if (outcome === 'lose') {
      const stat = speciesStat(enemy.base.id)
      stat.ko = (stat.ko ?? 0) + 1
      streak.value = 0
    }
    else if (outcome === 'win') {
      streak.value += 1
      bestStreak.value = Math.max(bestStreak.value, streak.value)
    }
    if (enemy.isShiny) {
      shinySeen.value += 1
      sinceShiny.value = 0
    }
    else {
      sinceShiny.value += 1
      longestDrought.value = Math.max(longestDrought.value, sinceShiny.value)
    }
  }

  function recordThrow(ball: BallId, enemyBaseId: string, caught: boolean) {
    const stat = balls.value[ball] ??= { thrown: 0, caught: 0 }
    stat.thrown += 1
    const target = speciesStat(enemyBaseId)
    target.balls = (target.balls ?? 0) + 1
    if (caught) {
      stat.caught += 1
      missStreak.value = 0
    }
    else {
      missStreak.value += 1
      longestMissStreak.value = Math.max(longestMissStreak.value, missStreak.value)
    }
  }

  function recordHit(playerId: string | undefined, damage: number) {
    const mon = owned(playerId)
    if (!mon || damage <= 0)
      return
    if (damage > (mon.record?.bestHit ?? 0))
      (mon.record ??= {}).bestHit = damage
    if (damage > bestHit.value) {
      bestHit.value = damage
      bestHitMon.value = mon.base.id
    }
  }

  function recordClicks(count: number, seconds: number) {
    if (count <= 0)
      return
    clicks.value += count
    if (seconds >= MIN_CPS_SECONDS && count >= MIN_CPS_CLICKS)
      bestCps.value = Math.max(bestCps.value, count / seconds)
  }

  function recordTrainer() {
    trainersBeaten.value += 1
  }

  function recordBurnout(monId: string) {
    bump(owned(monId), { burnouts: 1 })
  }

  function hasFullDex() {
    return useShlagedexStore().capturedBaseIds.size >= allShlagemons.length
  }

  function complete(done: DexDone) {
    if (dexDone.value)
      return
    dexDone.value = done
    const { t } = i18n.global
    toast.success(t('stores.stats.unlocked'), {
      category: 'achievement',
      level: 2,
      action: openAction('stats'),
    })
  }

  let started = false
  /**
   * À appeler une fois l'interface montée (les données sauvegardées sont alors
   * relues) : surveille l'argent, le temps en principal et la fin du Shlagédex.
   */
  function start() {
    if (started)
      return
    started = true
    const game = useGameStore()
    const dex = useShlagedexStore()
    const anomaly = useAnomalyStore()

    // Partie déjà terminée avant cette mise à jour : date inconnue.
    if (!initialised.value) {
      initialised.value = true
      if (hasFullDex() || anomaly.active || anomaly.bossDefeated)
        complete({ at: null, playSeconds: null })
    }
    watch(() => dex.capturedBaseIds.size, () => {
      if (hasFullDex()) {
        complete({
          at: Date.now(),
          playSeconds: usePlaytimeStore().seconds,
        })
      }
    }, { immediate: true })

    watch(() => game.shlagidolar, (now, before) => {
      if (now > before)
        dollarsEarned.value += now - before
      else
        dollarsSpent.value += before - now
    }, { flush: 'sync' })

    useIntervalFn(() => {
      bump(owned(dex.activeShlagemon?.id), { mainSec: MAIN_TICK_SECONDS })
    }, MAIN_TICK_SECONDS * 1000)
  }

  function reset() {
    initialised.value = false
    dexDone.value = null
    species.value = {}
    balls.value = {}
    for (const counter of [
      clicks,
      bestCps,
      streak,
      bestStreak,
      missStreak,
      longestMissStreak,
      trainersBeaten,
      dollarsEarned,
      dollarsSpent,
      shinySeen,
      sinceShiny,
      longestDrought,
      bestHit,
    ])
      counter.value = 0
    bestHitMon.value = null
    isVisible.value = false
  }

  return {
    initialised,
    dexDone,
    species,
    balls,
    clicks,
    bestCps,
    streak,
    bestStreak,
    missStreak,
    longestMissStreak,
    trainersBeaten,
    dollarsEarned,
    dollarsSpent,
    shinySeen,
    sinceShiny,
    longestDrought,
    bestHit,
    bestHitMon,
    isVisible,
    unlocked,
    open,
    start,
    recordFight,
    recordThrow,
    recordHit,
    recordClicks,
    recordTrainer,
    recordBurnout,
    reset,
  }
}, {
  persist: {
    omit: ['isVisible'],
  },
})
