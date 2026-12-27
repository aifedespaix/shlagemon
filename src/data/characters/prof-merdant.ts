import type { Character } from '~/type/character'

export const profMerdant: Character = {
  id: 'prof-merdant',
  name: 'Professeur Merdant',
  gender: 'male',
}

/** Pris par la maladie de l'espace : même homme, avec l'aura violette. */
export const contaminatedMerdant: Character = {
  ...profMerdant,
  aura: true,
}

/** Son air quand il annonce puis lance l'épreuve finale. */
export const CONTAMINATED_MERDANT_TRACK = '/audio/musics/anomaly/merdant.ogg'
