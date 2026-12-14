import type { LootTierId } from '~/type/lootbox'
import { defineStore } from 'pinia'
import { LOGIN_CYCLE_DAYS, LOGIN_MIN_GAP_MS, loginRewardTier } from '~/data/loginCalendar/rewards'
import { useLootBoxStore } from '~/stores/lootBox'
import { dayKey } from '~/utils/dayKey'

/**
 * Calendrier de connexion : une récompense par jour de jeu, sans pénalité si un
 * jour est manqué (la progression du calendrier est conservée, seule la série
 * en cours retombe). Anti-triche : une seule récompense par jour calendaire,
 * pas de récompense si l'horloge recule, et 12 h réelles minimum entre deux.
 */
export const useLoginCalendarStore = defineStore('loginCalendar', () => {
  /** Jours récompensés depuis le début (la position dans le calendrier en découle). */
  const total = ref(0)
  /** Série de jours consécutifs en cours. */
  const streak = ref(0)
  const bestStreak = ref(0)
  /** Dernier jour récompensé (`YYYY-MM-DD`) et son horodatage. */
  const lastDay = ref<string | null>(null)
  const lastAt = ref(0)
  /** Panneau ouvert (ouverture automatique ou depuis les paramètres). Non persisté. */
  const panelOpen = ref(false)

  /** Jours déjà cochés dans le calendrier affiché (0 à 30). */
  const done = computed(() => {
    if (total.value === 0)
      return 0
    const r = total.value % LOGIN_CYCLE_DAYS
    return r === 0
      ? LOGIN_CYCLE_DAYS
      : r
  })
  /** Numéro (1 à 30) du jour à récupérer. */
  const nextDay = computed(() => (total.value % LOGIN_CYCLE_DAYS) + 1)

  function canClaim(now = Date.now()): boolean {
    if (lastDay.value === null)
      return true
    if (now < lastAt.value)
      return false
    return dayKey(now) !== lastDay.value && now - lastAt.value >= LOGIN_MIN_GAP_MS
  }

  /** Série affichée : retombe à 0 si hier n'a pas été récompensé. */
  function currentStreak(now = Date.now()): number {
    if (lastDay.value === null)
      return 0
    const today = dayKey(now)
    const yesterday = dayKey(now - 24 * 60 * 60 * 1000)
    return lastDay.value === today || lastDay.value === yesterday
      ? streak.value
      : 0
  }

  /**
   * Récupère la récompense du jour.
   * @returns Le jour, le niveau et l'id de la boîte, ou `null` si déjà récupérée.
   */
  function claim(now = Date.now()): { day: number, tier: LootTierId, boxId: string | null } | null {
    if (!canClaim(now))
      return null
    const day = nextDay.value
    const tier = loginRewardTier(day)
    const yesterday = dayKey(now - 24 * 60 * 60 * 1000)
    streak.value = lastDay.value === yesterday
      ? streak.value + 1
      : 1
    bestStreak.value = Math.max(bestStreak.value, streak.value)
    lastDay.value = dayKey(now)
    lastAt.value = now
    total.value++
    const boxId = useLootBoxStore().grant(tier, 'login', `login:${total.value}`)
    return { day, tier, boxId }
  }

  /** Moment (ms) où la prochaine récompense sera disponible. */
  function nextAvailableAt(now = Date.now()): number {
    if (lastDay.value === null)
      return now
    const midnight = new Date(now)
    midnight.setHours(24, 0, 0, 0)
    return Math.max(midnight.getTime(), lastAt.value + LOGIN_MIN_GAP_MS)
  }

  function reset() {
    total.value = 0
    streak.value = 0
    bestStreak.value = 0
    lastDay.value = null
    lastAt.value = 0
  }

  return {
    total,
    streak,
    bestStreak,
    lastDay,
    lastAt,
    panelOpen,
    done,
    nextDay,
    canClaim,
    currentStreak,
    claim,
    nextAvailableAt,
    reset,
  }
}, {
  persist: {
    pick: [
      'total',
      'streak',
      'bestStreak',
      'lastDay',
      'lastAt',
    ],
  },
})
