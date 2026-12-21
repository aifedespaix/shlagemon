/** Dégâts d'un coup manuel (clic ou secousse du téléphone). */

/** Dégâts de base d'un coup manuel, aussi plancher du tirage. */
export const CLICK_BASE_DAMAGE = 10
/** Un coup manuel ne retire jamais plus de cette part des PV max de l'ennemi (au moins `CLICK_BASE_DAMAGE`). */
export const CLICK_MAX_HP_SHARE = 0.05

export interface ClickDamageRange {
  readonly min: number
  readonly max: number
}

/**
 * Fourchette du tirage : de l'attaque de base jusqu'au niveau moyen du Shlagédex
 * (même moyenne que le bonus global), plafonnée à 5 % des PV max de l'ennemi pour
 * qu'un clic ne trivialise ni les dresseurs ni les rois.
 */
export function clickDamageRange(averageLevel: number, defenderMaxHp: number): ClickDamageRange {
  const byLevel = Math.max(CLICK_BASE_DAMAGE, Math.round(averageLevel))
  const cap = Math.max(CLICK_BASE_DAMAGE, Math.ceil(defenderMaxHp * CLICK_MAX_HP_SHARE))
  return {
    min: CLICK_BASE_DAMAGE,
    max: Math.min(byLevel, cap),
  }
}

/** Tirage uniforme entier dans la fourchette (`random` dans [0, 1[). */
export function rollClickDamage(range: ClickDamageRange, random: number = Math.random()): number {
  return range.min + Math.floor(random * (range.max - range.min + 1))
}

/** Force du coup, de 0 (plancher) à 1 (plafond de la fourchette). */
export function clickPower(damage: number, range: ClickDamageRange): number {
  if (range.max <= range.min)
    return 0
  return Math.min(1, Math.max(0, (damage - range.min) / (range.max - range.min)))
}
