/**
 * Malus d'équipe : un Shlagémon principal très au-dessus du reste de l'équipe
 * réduit le bonus du Shlagédex (jusqu'à le rendre négatif).
 *
 * Référence = niveau moyen des `TEAM_REFERENCE_SIZE` meilleurs autres Shlagémons.
 * Le malus vaut `TEAM_MALUS_PER_LEVEL` % par niveau d'écart au-delà de
 * `TEAM_FREE_GAP`, plafonné à `TEAM_MALUS_MAX` %. Seul le haut de l'équipe compte :
 * les captures de bas niveau rangées au PC ne pénalisent personne.
 */
export const TEAM_REFERENCE_SIZE = 5
export const TEAM_FREE_GAP = 10
export const TEAM_MALUS_PER_LEVEL = 1.5
export const TEAM_MALUS_MAX = 25

/** Niveau moyen des meilleurs autres Shlagémons (0 s'il n'y en a pas). */
export function teamReferenceLevel(otherLevels: readonly number[]): number {
  const top = [...otherLevels].sort((a, b) => b - a).slice(0, TEAM_REFERENCE_SIZE)
  return top.length
    ? top.reduce((sum, l) => sum + l, 0) / top.length
    : 0
}

/** Malus en % (≥ 0) pour un principal de ce niveau ; 0 sans autre Shlagémon. */
export function teamMalusPercent(activeLevel: number, otherLevels: readonly number[]): number {
  if (!otherLevels.length)
    return 0
  const gap = activeLevel - teamReferenceLevel(otherLevels) - TEAM_FREE_GAP
  if (gap <= 0)
    return 0
  return Math.min(TEAM_MALUS_MAX, gap * TEAM_MALUS_PER_LEVEL)
}
