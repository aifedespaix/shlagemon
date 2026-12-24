import type { BallId } from '~/data/items/shlageball'
import type { DexShlagemon } from '~/type/shlagemon'
import type { MonRecord } from '~/utils/monRecord'
import type { CasinoGame, DayStat, MoneyKind } from '~/utils/statsLog'
import { defineStore } from 'pinia'
import { allShlagemons } from '~/data/shlagemons'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { dayKey } from '~/utils/dayKey'
import { openAction } from '~/utils/notificationActions'
import { dayEntry } from '~/utils/statsLog'

/** Compteurs par espèce adverse (au plus une entrée par espèce). */
export interface SpeciesStat {
  /** Fois où elle t'a mis K.-O. */
  ko?: number
  /** Balls lancées sur elle. */
  balls?: number
  /** Fois où tu l'as vaincue. */
  beat?: number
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
  const days = ref<DayStat[]>([])
  /** Secondes jouées par heure de la journée. */
  const hours = ref<number[]>(Array.from<number>({ length: 24 }).fill(0))
  const income = ref<Partial<Record<MoneyKind, number>>>({})
  const spending = ref<Partial<Record<MoneyKind, number>>>({})
  const casino = ref<Partial<Record<CasinoGame, { wagered: number, won: number }>>>({})
  const bourse = ref({
    invested: 0,
    cashed: 0,
    best: 0,
    worst: 0,
  })
  /** Écoutes par titre de Splotireichy. */
  const plays = ref<Record<string, number>>({})
  const slip = ref({ trades: 0, scams: 0, eggs: 0 })
  /** Captures attendues (somme des chances) et réussies, par ball. */
  const luck = ref<Partial<Record<BallId, { expected: number, caught: number }>>>({})

  /** Secondes passées dans chaque zone (au plus une entrée par zone). */
  const zoneSec = ref<Record<string, number>>({})
  /** Mini-jeux des villages (`id`) et jeux des PC (`pc:id`). */
  const games = ref<Record<string, { sec: number, played: number, wins: number }>>({})
  /** Loot boxes ouvertes par palier, et objets sortis des boîtes. */
  const boxes = ref<Record<string, number>>({})
  const boxItems = ref(0)
  const trips = ref(0)
  const rests = ref(0)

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

  function today(): DayStat {
    return dayEntry(days.value, dayKey(Date.now()), useShlagedexStore().capturedBaseIds.size)
  }

  function add<K extends string>(table: Partial<Record<K, number>>, key: K, n: number) {
    table[key] = (table[key] ?? 0) + n
  }

  /** Mouvement de Schlagidolars : positif = gagné. */
  function recordMoney(delta: number, kind: MoneyKind = 'other') {
    if (delta > 0) {
      dollarsEarned.value += delta
      add(income.value, kind, delta)
      today().earned += delta
    }
    else if (delta < 0) {
      dollarsSpent.value -= delta
      add(spending.value, kind, -delta)
    }
  }

  /** Une dépense annulée : elle disparaît des comptes au lieu de passer pour un gain. */
  function recordRefund(amount: number, kind: MoneyKind = 'other') {
    dollarsSpent.value -= amount
    add(spending.value, kind, -amount)
  }

  function recordCasino(game: CasinoGame, wagered: number, won: number) {
    const stat = casino.value[game] ??= { wagered: 0, won: 0 }
    stat.wagered += wagered
    stat.won += won
  }

  function recordInvest(cost: number) {
    bourse.value.invested += cost
  }

  function recordSale(proceeds: number, paid: number) {
    const result = Math.round(proceeds - paid)
    bourse.value.cashed += proceeds
    bourse.value.best = Math.max(bourse.value.best, result)
    bourse.value.worst = Math.min(bourse.value.worst, result)
  }

  function recordPlay(trackId: string) {
    add(plays.value as Partial<Record<string, number>>, trackId, 1)
  }

  function recordSlip(kind: 'trades' | 'scams' | 'eggs', n = 1) {
    slip.value[kind] += n
  }

  function recordGame(key: string, sec: number, result?: 'win' | 'lose' | 'draw') {
    const stat = games.value[key] ??= { sec: 0, played: 0, wins: 0 }
    stat.sec += Math.max(0, Math.round(sec))
    if (result)
      stat.played += 1
    if (result === 'win')
      stat.wins += 1
  }

  function recordBox(tier: string, items: number) {
    boxes.value[tier] = (boxes.value[tier] ?? 0) + 1
    boxItems.value += items
  }

  function recordTrip() {
    trips.value += 1
  }

  function recordRest() {
    rests.value += 1
  }

  /** Un relevé de présence : jour, heure, zone, Shlagémon principal. */
  function tick(seconds: number) {
    const day = today()
    day.sec += seconds
    day.species = useShlagedexStore().capturedBaseIds.size
    hours.value[new Date().getHours()] += seconds
    const zone = useZoneStore().currentId
    zoneSec.value[zone] = (zoneSec.value[zone] ?? 0) + seconds
    bump(owned(useShlagedexStore().activeShlagemon?.id), { mainSec: seconds })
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
      today().wins += 1
      const stat = speciesStat(enemy.base.id)
      stat.beat = (stat.beat ?? 0) + 1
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

  /** `chance` : probabilité affichée au lancer, en %. */
  function recordThrow(ball: BallId, enemyBaseId: string, caught: boolean, chance?: number) {
    if (chance !== undefined) {
      const fortune = luck.value[ball] ??= { expected: 0, caught: 0 }
      fortune.expected += Math.min(100, Math.max(0, chance)) / 100
      fortune.caught += caught ? 1 : 0
    }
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

    today()
    useIntervalFn(() => tick(MAIN_TICK_SECONDS), MAIN_TICK_SECONDS * 1000)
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
      boxItems,
      trips,
      rests,
    ])
      counter.value = 0
    bestHitMon.value = null
    days.value = []
    hours.value = Array.from<number>({ length: 24 }).fill(0)
    income.value = {}
    spending.value = {}
    casino.value = {}
    bourse.value = {
      invested: 0,
      cashed: 0,
      best: 0,
      worst: 0,
    }
    plays.value = {}
    slip.value = { trades: 0, scams: 0, eggs: 0 }
    luck.value = {}
    zoneSec.value = {}
    games.value = {}
    boxes.value = {}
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
    days,
    hours,
    income,
    spending,
    casino,
    bourse,
    plays,
    slip,
    luck,
    zoneSec,
    games,
    boxes,
    boxItems,
    trips,
    rests,
    recordGame,
    recordBox,
    recordTrip,
    recordRest,
    recordMoney,
    recordRefund,
    recordCasino,
    recordInvest,
    recordSale,
    recordPlay,
    recordSlip,
    tick,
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
