import { allShlagemons } from '~/data/shlagemons'

/**
 * Species needed to open the laboratory: every one except the legendaries,
 * which are only met inside it.
 */
export const LAB_UNLOCK_SPECIES = allShlagemons.filter(b => b.speciality !== 'legendary').length

/** From this collection size on, the laboratory is shown as the main goal. */
export const LAB_OBJECTIVE_VISIBLE_FROM = 100
