import type { Character } from '~/type/character'

/**
 * Regulars of the village bars. They have no illustration yet: an icon stands
 * in for their portrait until one is drawn in `public/characters/<id>/`.
 */

/** Landlady of every bar: she corrects the nonsense of her customers. */
export const josiane: Character = {
  id: 'bar-josiane',
  name: 'Josiane',
  gender: 'female',
  icon: 'i-game-icons:beer-stein',
}

/** Barfly who knows how kings pick their Shlagémons. */
export const gege: Character = {
  id: 'bar-gege',
  name: 'Gégé',
  gender: 'male',
  icon: 'i-game-icons:drinking',
}

/** "Pure breed" activist who refuses to mix types. */
export const kevin: Character = {
  id: 'bar-kevin',
  name: 'Kévin',
  gender: 'male',
  icon: 'i-game-icons:megaphone',
}

/** Old-school poacher who only trusts the basic Shlageball. */
export const raymond: Character = {
  id: 'bar-raymond',
  name: 'Raymond',
  gender: 'male',
  icon: 'i-game-icons:fishing-net',
}

/** Would-be mayor who sees welfare everywhere, even in the Multi-EXP. */
export const jeanMi: Character = {
  id: 'bar-jean-mi',
  name: 'Jean-Mi',
  gender: 'male',
  icon: 'i-game-icons:tie',
}

/** Collector who completed every reachable species. */
export const mireille: Character = {
  id: 'bar-mireille',
  name: 'Mireille',
  gender: 'female',
  icon: 'i-game-icons:book-cover',
}
