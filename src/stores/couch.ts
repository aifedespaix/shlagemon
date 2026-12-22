import type { DexShlagemon } from '~/type/shlagemon'
import type { CouchSeat } from '~/utils/couch'
import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { notifyAchievement } from '~/stores/achievements'
import { COUCH_SEATS, couchProgress, couchRemainingMs, couchStart, couchState } from '~/utils/couch'
import { applyCurrentStats, applyStats } from '~/utils/dexFactory'
import { travelAction } from '~/utils/notificationActions'

/**
 * Le canapé de Caillou : des Shlagémons posés devant la télé redescendent
 * d'un niveau par minute jusqu'au niveau demandé (voir `~/utils/couch`).
 * La mise à jour est paresseuse : on recalcule depuis l'horodatage, donc ça
 * continue hors ligne. Le Shlagémon est « occupé » tant qu'il est assis.
 */
export const useCouchStore = defineStore('couch', () => {
  const dex = useShlagedexStore()
  const seats = ref<CouchSeat[]>([])
  const now = ref(Date.now())

  const freeSeats = computed(() => Math.max(0, COUCH_SEATS - seats.value.length))

  function seatOf(monId: string): CouchSeat | undefined {
    return seats.value.find(s => s.monId === monId)
  }

  /** Un Shlagémon peut s'asseoir s'il est libre, qu'il reste une place et qu'il a un niveau à perdre. */
  function canSit(mon: DexShlagemon): boolean {
    return !mon.busy && !mon.resting && mon.lvl > 1 && freeSeats.value > 0
  }

  /** Pose un Shlagémon sur le canapé, jusqu'à `target` (entre 1 et son niveau − 1). */
  function sit(monId: string, target: number): boolean {
    const mon = dex.shlagemons.find(m => m.id === monId)
    if (!mon || !canSit(mon))
      return false
    const goal = Math.round(Math.min(mon.lvl - 1, Math.max(1, target)))
    const t = Date.now()
    seats.value.push({
      monId,
      startedAt: t,
      from: couchStart(mon.lvl, mon.xp),
      target: goal,
    })
    dex.setBusy(monId, true)
    useQuestsStore().note('couch')
    now.value = t
    return true
  }

  /** Reporte l'état de la séance sur le Shlagémon (niveau, XP, stats). */
  function settle(mon: DexShlagemon, seat: CouchSeat, t: number): boolean {
    const s = couchState(seat, t)
    const levelChanged = mon.lvl !== s.lvl
    mon.lvl = s.lvl
    mon.xp = s.xp
    if (levelChanged) {
      if (mon.rarityFollowsLevel)
        mon.rarity = mon.lvl
      applyStats(mon)
      applyCurrentStats(mon)
    }
    return s.done
  }

  function standUp(monId: string) {
    seats.value = seats.value.filter(s => s.monId !== monId)
    dex.setBusy(monId, false)
  }

  /** Le Shlagémon se lève maintenant, au niveau où il en est. */
  function leave(monId: string): boolean {
    const seat = seatOf(monId)
    const mon = dex.shlagemons.find(m => m.id === monId)
    if (!seat || !mon)
      return false
    settle(mon, seat, Date.now())
    standUp(monId)
    now.value = Date.now()
    return true
  }

  function tick() {
    const t = Date.now()
    now.value = t
    for (const seat of [...seats.value]) {
      const mon = dex.shlagemons.find(m => m.id === seat.monId)
      if (!mon) {
        // Dex pas encore rechargé : on ne touche à rien.
        if (dex.shlagemons.length)
          seats.value = seats.value.filter(s => s !== seat)
        continue
      }
      if (settle(mon, seat, t)) {
        standUp(seat.monId)
        notifyAchievement({ type: 'tally', key: 'couch' })
        toast.success(i18n.global.t('stores.couch.done', {
          name: i18n.global.t(mon.base.name),
          lvl: mon.lvl,
        }), {
          category: 'shlagemon',
          level: 2,
          action: travelAction('couch'),
        })
      }
    }
  }

  if (!import.meta.env.SSR)
    useIntervalFn(tick, 1000)

  return {
    seats,
    now,
    freeSeats,
    seatOf,
    canSit,
    sit,
    leave,
    tick,
    remainingMs: (monId: string) => {
      const seat = seatOf(monId)
      return seat
        ? couchRemainingMs(seat, now.value)
        : 0
    },
    progress: (monId: string) => {
      const seat = seatOf(monId)
      return seat
        ? couchProgress(seat, now.value)
        : 0
    },
  }
}, {
  persist: {
    pick: ['seats'],
    afterHydrate(ctx) {
      (ctx.store as ReturnType<typeof useCouchStore>).tick()
    },
  },
})
