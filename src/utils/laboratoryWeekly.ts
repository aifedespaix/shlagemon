import type { TypeName } from '~/type'
import { shlagemonTypes } from '~/data/shlagemons-type'

/** Bonus de Shlagpur quand le Shlagémon actif est du type de la semaine. */
export const WEEKLY_TYPE_BONUS = 1.5

/** Numéro de semaine depuis le 1ᵉʳ janvier 1970 (lundi → dimanche, UTC). */
export function weekNumber(date: Date): number {
  const DAY = 86_400_000
  // Le 1ᵉʳ janvier 1970 est un jeudi : on décale de 3 jours pour commencer au lundi.
  return Math.floor((Math.floor(date.getTime() / DAY) + 3) / 7)
}

/** Type mis en avant cette semaine : tourne sur tous les types. */
export function weeklyType(date: Date = new Date()): TypeName {
  const ids = Object.keys(shlagemonTypes) as TypeName[]
  return ids[weekNumber(date) % ids.length]
}
