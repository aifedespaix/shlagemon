import { dayKey } from '~/utils/dayKey'
import { dollarsPerWin } from '~/utils/lootEconomy'

/** Monnaies échangeables au guichet du casino. */
export type CasinoCurrency = 'shlagidolar' | 'shlagidiamond' | 'shlagpur'

/** Frais de change à l'achat de jetons (5 %). */
export const FEE_BUY = 0.05
/** Part de la valeur rendue quand on remet des jetons en dollars (85 %). */
export const RATE_OUT = 0.85
/** Jetons convertibles en dollars par jour. */
export const CHIPS_TO_DOLLARS_CAP = 600
/** Variation maximale du cours du jour des monnaies rares (±10 %). */
export const COURSE_SPREAD = 0.1

export type CasinoBoxTier = 'normal' | 'rare' | 'epic'
/** Prix des boîtes du guichet, en jetons (pas de boîte légendaire). */
export const BOX_PRICES: Record<CasinoBoxTier, number> = { normal: 225, rare: 1050, epic: 3750 }
/** Achats maximum par jour et par niveau de boîte. */
export const BOX_CAPS: Record<CasinoBoxTier, number> = { normal: 3, rare: 2, epic: 1 }
/** Boîtes maximum par jour, tous niveaux confondus. */
export const BOX_DAY_CAP = 3
export const BOX_TIERS: readonly CasinoBoxTier[] = ['normal', 'rare', 'epic']

function mul32(seed: number): number {
  let t = (seed + 0x6D2B79F5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Numéro stable d'un jour calendaire (`YYYY-MM-DD`). */
export function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000)
}

/** Valeur en dollars d'un jeton, indexée sur l'économie du joueur. */
export function chipDollars(level: number): number {
  return Math.max(1, dollarsPerWin(level) / 10)
}

/** Cours du jour (0,9 à 1,1) d'une monnaie, identique pour tout le monde ce jour-là. */
export function dailyCourse(currency: CasinoCurrency, key: string): number {
  if (currency === 'shlagidolar')
    return 1
  const salt = currency === 'shlagidiamond'
    ? 7
    : 13
  return 1 - COURSE_SPREAD + 2 * COURSE_SPREAD * mul32(dayNumber(key) * 104729 + salt)
}

/** Valeur de référence en dollars d'une unité de monnaie (avant cours du jour). */
export function baseDollars(currency: CasinoCurrency, level: number): number {
  const v = dollarsPerWin(level)
  const l = Math.max(1, level)
  if (currency === 'shlagidiamond')
    return 100 * v / l
  if (currency === 'shlagpur')
    return 0.3 * v
  return 1
}

/** Valeur en dollars d'une unité de monnaie aujourd'hui. */
export function todayDollars(currency: CasinoCurrency, level: number, key: string): number {
  return baseDollars(currency, level) * dailyCourse(currency, key)
}

/** Jetons reçus pour `amount` unités d'une monnaie, frais de change déduits. */
export function chipsFor(currency: CasinoCurrency, amount: number, level: number, key: string): number {
  if (amount <= 0)
    return 0
  return Math.floor(amount * todayDollars(currency, level, key) / chipDollars(level) * (1 - FEE_BUY))
}

/** Combien d'unités de monnaie il faut pour obtenir au moins un jeton. */
export function unitsPerChip(currency: CasinoCurrency, level: number, key: string): number {
  return chipDollars(level) / (todayDollars(currency, level, key) * (1 - FEE_BUY))
}

/** Dollars reçus pour `chips` jetons remis (commission de 15 %). */
export function dollarsForChips(chips: number, level: number): number {
  if (chips <= 0)
    return 0
  return Math.floor(chips * chipDollars(level) * RATE_OUT)
}

/** Jetons convertibles en dollars encore permis aujourd'hui. */
export function chipsToDollarsLeft(usedToday: number): number {
  return Math.max(0, CHIPS_TO_DOLLARS_CAP - usedToday)
}

/** Tendance du cours du jour : `up`, `down` ou `flat`. */
export function courseTrend(currency: CasinoCurrency, key: string): 'up' | 'down' | 'flat' {
  const c = dailyCourse(currency, key)
  if (c > 1.02)
    return 'up'
  if (c < 0.98)
    return 'down'
  return 'flat'
}

export { dayKey }

/** Jetons obtenus pour une unité de monnaie (frais compris), avant arrondi. */
export function chipsPerUnit(currency: CasinoCurrency, level: number, key: string): number {
  return todayDollars(currency, level, key) * (1 - FEE_BUY) / chipDollars(level)
}
