/**
 * Occupation des lits de l'auberge, vue de l'écran : un dormeur garde son lit,
 * et celui qu'on réveille reste visible le temps de se lever.
 */
export type BedPhase = 'entering' | 'asleep' | 'waking'

export interface Bed {
  id: string
  phase: BedPhase
}

/**
 * Nouvelle disposition des lits à partir de la précédente et des dormeurs.
 *
 * @param previous - Un élément par lit, `null` si libre.
 * @param sleeping - Identifiants des Shlagémons au repos.
 * @param preferred - Lit touché par le joueur, pour le prochain arrivant.
 */
export function syncBeds(previous: readonly (Bed | null)[], sleeping: readonly string[], preferred?: number | null): (Bed | null)[] {
  const beds = previous.map((bed): Bed | null => {
    if (!bed)
      return null
    const stays = sleeping.includes(bed.id)
    if (bed.phase === 'waking') {
      return stays
        ? { id: bed.id, phase: 'entering' }
        : bed
    }
    return stays
      ? bed
      : { id: bed.id, phase: 'waking' }
  })
  let wanted = preferred
  for (const id of sleeping) {
    if (beds.some(b => b?.id === id))
      continue
    let index = wanted != null && !beds[wanted]
      ? wanted
      : beds.indexOf(null)
    // Plus de lit vide : on prend celui d'un Shlagémon qui est en train de partir.
    if (index < 0)
      index = beds.findIndex(b => b?.phase === 'waking')
    if (index >= 0)
      beds[index] = { id, phase: 'entering' }
    wanted = null
  }
  return beds
}
