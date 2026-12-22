import type { AutoLevels, AutoMilestone, AutoTrackId } from '~/utils/autoShooter'
import { defineStore } from 'pinia'
import { AUTO_MAX_LEVEL, AUTO_MILESTONES, AUTO_TRACK_IDS, autoCost, autoCritPower, chainAfterManualMiss, chainMultiplier, emptyLevels, expectedPerMinute, hasMilestone, investedAt, nextChain, PASSIVE_INTERVAL_MS, passiveGain, rollDensity, rollShot, SURCHARGE_UNLOCK_INVESTED, surchargeCooldownMs, totalLevels } from '~/utils/autoShooter'

export interface AutoBombResult {
  hit: boolean
  crit: boolean
  /** Nombre d'astéroïdes visés (0 si raté). */
  count: number
  /** Multiplicateur de chaîne appliqué (chaîne avant la bombe). */
  multiplier: number
  /** Puissance du critique (1 sans critique). */
  critPower: number
}

/**
 * Tireur automatique du laboratoire : niveaux achetés en Schlags purs, chaîne
 * de bombes réussies. Il ne tire que quand le laboratoire est ouvert (le
 * composant du labo le pilote) et jamais sur les reliques ni pendant une vague.
 */
export const useAutoShooterStore = defineStore('autoShooter', () => {
  const game = useGameStore()
  const levels = ref<AutoLevels>(emptyLevels())
  const enabled = ref(true)
  /** Bonus de chaîne courant (non sauvegardé : repart de zéro à chaque session). */
  const chain = ref(0)
  /** Dernier gain d'une bombe, pour l'affichage. */
  const lastGain = ref(0)
  /** Instant où la surcharge sera de nouveau prête. */
  const surchargeReadyAt = ref(0)

  const invested = computed(() => investedAt(levels.value))
  const perMinute = computed(() => expectedPerMinute(levels.value))
  const multiplier = computed(() => chainMultiplier(chain.value, levels.value))

  function costOf(track: AutoTrackId): number | null {
    return autoCost(track, levels.value[track])
  }

  function canBuy(track: AutoTrackId): boolean {
    const c = costOf(track)
    return c !== null && game.shlagpur >= c
  }

  function buy(track: AutoTrackId): boolean {
    const c = costOf(track)
    if (c === null || game.shlagpur < c)
      return false
    game.addShlagpur(-c)
    levels.value[track] += 1
    claimBoxes()
    return true
  }

  /**
   * Donne les boîtes des paliers atteints, une seule fois chacune (la clé est gardée
   * par le store des boîtes). Rejouable : une partie déjà avancée les reçoit à l'ouverture du labo.
   */
  function claimBoxes(): AutoMilestone[] {
    const lootBox = useLootBoxStore()
    const total = totalLevels(levels.value)
    return AUTO_MILESTONES.filter(m => m.box && total >= m.at && lootBox.grant(m.box, 'laboratory', `autoShooter:${m.id}`))
  }

  /** Lance une bombe : tirage, mise à jour de la chaîne. Le gain réel est calculé par le labo. */
  function rollBomb(random: () => number = Math.random): AutoBombResult {
    const roll = rollShot(levels.value, random(), random())
    const multiplierBefore = chainMultiplier(chain.value, levels.value)
    chain.value = nextChain(chain.value, roll.hit, levels.value)
    return {
      hit: roll.hit,
      crit: roll.crit,
      count: roll.hit
        ? rollDensity(levels.value.density, random())
        : 0,
      multiplier: multiplierBefore,
      critPower: roll.crit
        ? autoCritPower(levels.value.crit)
        : 1,
    }
  }

  /** Le champ d'astéroïdes est ouvert : le tireur tire pour de vrai, pas de versement passif. */
  const labOpen = ref(false)
  const passivePerMinute = computed(() => passiveGain(levels.value) * (60_000 / PASSIVE_INTERVAL_MS))

  if (!import.meta.env.SSR) {
    // Tireur maxé : hors du labo, il verse sa part toutes les 10 s (jeu ouvert seulement).
    useIntervalFn(() => {
      if (!enabled.value || labOpen.value)
        return
      const gain = passiveGain(levels.value)
      if (gain > 0)
        game.addShlagpur(gain)
    }, PASSIVE_INTERVAL_MS)
  }

  const surchargeUnlocked = computed(() => hasMilestone(levels.value, 'surcharge') || invested.value >= SURCHARGE_UNLOCK_INVESTED)

  function surchargeRemainingMs(now: number): number {
    return Math.max(0, surchargeReadyAt.value - now)
  }

  /** Arme le temps de recharge : vrai si la surcharge pouvait partir. */
  function useSurcharge(now: number = Date.now()): boolean {
    if (!surchargeUnlocked.value || surchargeRemainingMs(now) > 0)
      return false
    surchargeReadyAt.value = now + surchargeCooldownMs(levels.value)
    // Une surcharge réussie compte comme une bombe réussie pour la chaîne.
    chain.value = nextChain(chain.value, true, levels.value)
    return true
  }

  /** Raté du tir manuel dans le labo : le seul événement qui abîme la chaîne. */
  function manualMiss() {
    chain.value = chainAfterManualMiss(chain.value)
  }

  let clockPausedAt: number | null = null

  /** Dialogue : la recharge de la surcharge s'arrête. */
  function pauseClock(now: number = Date.now()) {
    if (clockPausedAt === null)
      clockPausedAt = now
  }

  /** Fin du dialogue : la recharge reprend où elle s'était arrêtée. */
  function resumeClock(now: number = Date.now()) {
    if (clockPausedAt === null)
      return
    if (surchargeReadyAt.value > clockPausedAt)
      surchargeReadyAt.value += now - clockPausedAt
    clockPausedAt = null
  }

  function resetChain() {
    chain.value = 0
  }

  function reset() {
    levels.value = emptyLevels()
    enabled.value = true
    chain.value = 0
    lastGain.value = 0
    surchargeReadyAt.value = 0
  }

  const allMaxed = computed(() => AUTO_TRACK_IDS.every(id => levels.value[id] >= AUTO_MAX_LEVEL))

  return {
    levels,
    enabled,
    chain,
    lastGain,
    labOpen,
    passivePerMinute,
    surchargeReadyAt,
    surchargeUnlocked,
    surchargeRemainingMs,
    useSurcharge,
    invested,
    perMinute,
    multiplier,
    allMaxed,
    costOf,
    canBuy,
    buy,
    claimBoxes,
    rollBomb,
    manualMiss,
    pauseClock,
    resumeClock,
    resetChain,
    reset,
  }
}, {
  persist: {
    pick: ['levels', 'enabled', 'surchargeReadyAt'],
  },
})
