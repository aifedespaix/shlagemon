import type { DexShlagemon } from '~/type/shlagemon'
import { allShlagemons } from '~/data/shlagemons'

/**
 * Bonus caché « vétéran » : plus un Shlagémon a battu d'espèces différentes,
 * plus ses stats de combat augmentent. Un Shlagémon utilisé partout vaut mieux
 * qu'un neuf.
 *
 * bonus = SPECIES_BONUS_MAX × √(espèces battues ÷ espèces totales), plafonné.
 */
export const SPECIES_BONUS_MAX = 0.1

/** Nombre total d'espèces du Shlagédex, lu dans les données. */
export function totalSpeciesCount(): number {
  return allShlagemons.length
}

/**
 * Bonus multiplicatif (ex. 0.05 = +5 %) pour un nombre d'espèces battues.
 * Repères avec ~170 espèces : 10 ≈ +2,4 %, 43 ≈ +5 %, 170 = +10 %.
 */
export function speciesBonusRatio(defeatedCount: number, total = totalSpeciesCount()): number {
  if (total <= 0 || defeatedCount <= 0)
    return 0
  const ratio = Math.min(1, defeatedCount / total)
  return Math.min(SPECIES_BONUS_MAX, SPECIES_BONUS_MAX * Math.sqrt(ratio))
}

/** Multiplicateur à appliquer aux stats de combat d'un Shlagémon (≥ 1). */
export function speciesBonusMultiplier(mon: Pick<DexShlagemon, 'defeatedSpecies'>): number {
  return 1 + speciesBonusRatio(mon.defeatedSpecies?.length ?? 0)
}

/** Enregistre une espèce battue (une espèce n'est comptée qu'une fois). */
export function recordDefeatedSpecies(mon: DexShlagemon, speciesId: string): boolean {
  const list = mon.defeatedSpecies ?? (mon.defeatedSpecies = [])
  if (list.includes(speciesId))
    return false
  list.push(speciesId)
  return true
}
