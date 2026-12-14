import type { BaseShlagemon } from '~/type'
import { shlagemonTypes } from './shlagemons-type'

/**
 * Professeur Merdant, dernier adversaire du boss final : contaminé par la
 * maladie de l'espace (chromatique) et combattant en Shlagémon. Défini ici et
 * non dans `data/shlagemons/` pour ne jamais entrer dans le Shlagédex.
 */
export const merdantBoss: BaseShlagemon = {
  id: 'prof-merdant',
  name: 'data.finalBoss.merdant.name',
  description: 'data.finalBoss.merdant.description',
  types: [shlagemonTypes.psy, shlagemonTypes.poison],
  speciality: 'unique',
}
