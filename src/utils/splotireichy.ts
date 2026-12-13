import { winValue } from './breeding'

/**
 * Abonnement Splotireichy (le lecteur musical du cybercafé) : un piège assumé.
 *
 * - Le prix du premier jour se calibre comme les autres prix du jeu : un
 *   nombre de victoires de la meilleure zone sauvage (`winValue`), donc il
 *   reste cohérent avec les gains à n'importe quel moment de la partie.
 * - Ensuite, 1 % de l'argent du joueur est prélevé chaque jour calendaire,
 *   sans moyen d'arrêter. Un jour manqué se rattrape, dans la limite de
 *   `SPLOT_MAX_CATCHUP_DAYS` jours (au-delà, l'abonnement « oublie »).
 */

/** Nombre de victoires que vaut le premier jour d'abonnement. */
export const SPLOT_PRICE_WINS = 10
/** Remise affichée (le prix barré est le prix « normal »). */
export const SPLOT_PROMO_PERCENT = 30
/** Part de l'argent prélevée chaque jour. */
export const SPLOT_DAILY_RATE = 0.01
/** Jours manqués rattrapés au maximum à la reconnexion. */
export const SPLOT_MAX_CATCHUP_DAYS = 7
/** Taille maximale de l'historique des prélèvements. */
export const SPLOT_MAX_LEDGER = 60
export const SPLOT_MAX_NAME_LENGTH = 24

const DAY_MS = 24 * 60 * 60 * 1000

/** Prix payé à l'inscription (promo comprise). */
export function splotPrice(highestWildLevel: number): number {
  return Math.max(1, Math.round(SPLOT_PRICE_WINS * winValue(highestWildLevel)))
}

/** Prix barré affiché avant la remise. */
export function splotFullPrice(highestWildLevel: number): number {
  return Math.round(splotPrice(highestWildLevel) / (1 - SPLOT_PROMO_PERCENT / 100))
}

/** Prélèvement d'un jour : 1 % de l'argent, 1 au minimum tant qu'il en reste. */
export function splotDailyDebit(money: number): number {
  if (!(money >= 1))
    return 0
  return Math.min(Math.floor(money), Math.max(1, Math.floor(money * SPLOT_DAILY_RATE)))
}

/** Nombre de jours calendaires entre deux clés `YYYY-MM-DD` (négatif si `to` précède `from`). */
export function splotDaysBetween(from: string, to: string): number {
  const parse = (key: string) => {
    const [y, m, d] = key.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((parse(to) - parse(from)) / DAY_MS)
}

/** Nettoie le nom du profil. */
export function cleanSplotName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, SPLOT_MAX_NAME_LENGTH)
}
