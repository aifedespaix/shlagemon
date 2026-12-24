import { appeaux, SPACE_APPEAU } from '~/data/appeaux'

export interface LevelRange { min: number, max: number }

/**
 * Niveaux imposés aux sauvages par l'appeau actif, bornés au plafond du jeu ;
 * `null` quand aucun appeau ne sonne.
 */
export function appeauRange(active: number | null, grandLevel: number, maxLevel: number): LevelRange | null {
  if (active === null)
    return null
  if (active === SPACE_APPEAU) {
    const level = Math.min(maxLevel, Math.max(1, Math.round(grandLevel)))
    return { min: level, max: level }
  }
  const appeau = appeaux[active]
  if (!appeau || appeau.min > maxLevel)
    return null
  return {
    min: appeau.min,
    max: Math.min(maxLevel, appeau.max),
  }
}

export function rollAppeauLevel(range: LevelRange, rng: () => number = Math.random): number {
  return range.min + Math.floor(rng() * (range.max - range.min + 1))
}

/** Suite de cris (0 à 3) d'une manche du concours. */
export function drawCries(length: number, rng: () => number = Math.random): number[] {
  return Array.from({ length }, () => Math.floor(rng() * 4))
}
