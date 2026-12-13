import type { LootTierId } from '~/type/lootbox'

/** Nombre de jours d'un calendrier : après le dernier, un nouveau commence. */
export const LOGIN_CYCLE_DAYS = 30

/** Délai réel minimal entre deux récompenses (anti changement de date). */
export const LOGIN_MIN_GAP_MS = 12 * 60 * 60 * 1000

/**
 * Boîte du jour `day` (1 à 30) : une normale chaque jour, une rare tous les 5
 * jours, une épique aux jours 10 et 20, une légendaire au jour 30.
 */
export function loginRewardTier(day: number): LootTierId {
  if (day === LOGIN_CYCLE_DAYS)
    return 'legendary'
  if (day % 10 === 0)
    return 'epic'
  if (day % 5 === 0)
    return 'rare'
  return 'normal'
}
