import type { Character } from '~/type/character'

/**
 * Regulars of the village bars, each a pun on a real public figure known for
 * their misdeeds, like the zone kings. A character whose portrait
 * is not drawn yet in `public/characters/<id>/` has an `icon` instead: remove
 * it once the portrait exists.
 */

/** Owner of every bar. Convicted of fraud, freed on health grounds, cashes in. */
export const balkanusse: Character = {
  id: 'patrick-balkanusse',
  name: 'Patrick Balkanusse',
  gender: 'male',
}

/** Barfly. Drinks, gropes and lectures everyone on balls. */
export const despoivrieu: Character = {
  id: 'gerard-despoivrieu',
  name: 'Gérard Despoivrieu',
  gender: 'male',
}

/** Sees a "great replacement" in every recapture. */
export const zemmerde: Character = {
  id: 'eric-zemmerde',
  name: 'Éric Zemmerde',
  gender: 'male',
}

/** Monotype team picked for the haircut, films everything, never has a plan. */
export const bavardella: Character = {
  id: 'jordan-bavardella',
  name: 'Jordan Bavardella',
  gender: 'male',
}

/** Rants about handouts, loves XP earned without fighting. */
export const filou: Character = {
  id: 'francois-filou',
  name: 'François Filou',
  gender: 'male',
}

/** Wants a complete Shlagédex, of "white race" Shlagémons only. */
export const moranus: Character = {
  id: 'nadine-moranus',
  name: 'Nadine Moranus',
  gender: 'female',
}

/** Media and ports tycoon, tried for corruption in Africa. Sues whoever says he sues. No portrait yet. */
export const volore: Character = {
  id: 'vincent-volore',
  name: 'Vincent Volloré',
  gender: 'male',
  icon: 'i-carbon-money',
}

/** Family firm of the triangular trade, "logistics" today. Sends mails, never shows up. */
export const dugenou: Character = {
  id: 'dugenou-et-fils',
  name: 'Dugenou et Fils',
  gender: 'unknown',
  icon: 'i-carbon-delivery',
}
