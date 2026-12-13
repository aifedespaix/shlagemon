import { defineStore } from 'pinia'
import { dayKey } from '~/utils/dayKey'
import {
  cleanSplotName,
  SPLOT_MAX_CATCHUP_DAYS,
  SPLOT_MAX_LEDGER,
  splotDailyDebit,
  splotDaysBetween,
  splotPrice,
} from '~/utils/splotireichy'

export interface SplotLedgerEntry {
  /** Jour du prélèvement (`YYYY-MM-DD`). */
  readonly day: string
  readonly amount: number
  readonly kind: 'signup' | 'daily'
}

export interface SplotSettlement {
  /** Jours prélevés. */
  days: number
  /** Total prélevé. */
  amount: number
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Abonnement Splotireichy : une fois payé, 1 % de l'argent part chaque jour
 * et le bouton « Se désabonner » ne marche jamais (c'est le gag).
 * Anti-triche comme le calendrier de connexion : un seul prélèvement par jour
 * calendaire, rien si l'horloge recule, rattrapage limité.
 */
export const useSplotireichyStore = defineStore('splotireichy', () => {
  const subscribed = ref(false)
  /** Nom du profil (vide : on affiche le pseudo du joueur). */
  const name = ref('')
  const lastDay = ref<string | null>(null)
  const lastAt = ref(0)
  const totalPaid = ref(0)
  const daysCharged = ref(0)
  const unsubscribeAttempts = ref(0)
  const ledger = ref<SplotLedgerEntry[]>([])

  function record(entry: SplotLedgerEntry) {
    ledger.value.push(entry)
    if (ledger.value.length > SPLOT_MAX_LEDGER)
      ledger.value.splice(0, ledger.value.length - SPLOT_MAX_LEDGER)
  }

  /** Prix du premier jour avec la meilleure zone actuelle. */
  function price(): number {
    return splotPrice(useWildLevelStore().highestWildLevel)
  }

  function canAfford(): boolean {
    return useGameStore().shlagidolar >= price()
  }

  /** S'abonne : paie le premier jour. `false` si le joueur n'a pas assez ou l'est déjà. */
  function subscribe(now = Date.now()): boolean {
    if (subscribed.value || !canAfford())
      return false
    const cost = price()
    useGameStore().addShlagidolar(-cost)
    subscribed.value = true
    lastDay.value = dayKey(now)
    lastAt.value = now
    totalPaid.value += cost
    daysCharged.value = 1
    record({ day: lastDay.value, amount: cost, kind: 'signup' })
    return true
  }

  /**
   * Prélève les jours calendaires écoulés depuis le dernier prélèvement.
   * Ne fait rien si l'horloge a reculé.
   */
  function settle(now = Date.now()): SplotSettlement {
    const result: SplotSettlement = { days: 0, amount: 0 }
    if (!subscribed.value || lastDay.value === null || now < lastAt.value)
      return result
    const today = dayKey(now)
    const elapsed = splotDaysBetween(lastDay.value, today)
    if (elapsed <= 0)
      return result
    const days = Math.min(elapsed, SPLOT_MAX_CATCHUP_DAYS)
    const game = useGameStore()
    for (let i = days - 1; i >= 0; i--) {
      const amount = splotDailyDebit(game.shlagidolar)
      if (amount > 0)
        game.addShlagidolar(-amount)
      record({
        day: dayKey(now - i * DAY_MS),
        amount,
        kind: 'daily',
      })
      result.amount += amount
    }
    result.days = days
    totalPaid.value += result.amount
    daysCharged.value += days
    lastDay.value = today
    lastAt.value = now
    return result
  }

  /** Le bouton « Se désabonner » : échoue toujours. */
  function tryUnsubscribe(): false {
    unsubscribeAttempts.value++
    return false
  }

  function rename(raw: string) {
    name.value = cleanSplotName(raw)
  }

  function reset() {
    subscribed.value = false
    name.value = ''
    lastDay.value = null
    lastAt.value = 0
    totalPaid.value = 0
    daysCharged.value = 0
    unsubscribeAttempts.value = 0
    ledger.value = []
  }

  return {
    subscribed,
    name,
    lastDay,
    lastAt,
    totalPaid,
    daysCharged,
    unsubscribeAttempts,
    ledger,
    price,
    canAfford,
    subscribe,
    settle,
    tryUnsubscribe,
    rename,
    reset,
  }
}, {
  persist: {
    pick: [
      'subscribed',
      'name',
      'lastDay',
      'lastAt',
      'totalPaid',
      'daysCharged',
      'unsubscribeAttempts',
      'ledger',
    ],
  },
})
