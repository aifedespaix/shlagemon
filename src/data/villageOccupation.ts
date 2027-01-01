import type { VfMissionId } from '~/data/villageF'
import type { Character } from '~/type/character'
import type { VillageZoneId } from '~/type/zone'

/** Ce qu'un village libéré offre, pour toujours. Voir `utils/liberation.ts`. */
export type Liberation = 'dollars' | 'xp' | 'shop' | 'eggs' | 'breeding' | 'dojo' | 'shlagpur'

/** Les villages occupés pendant l'anomalie, tant que le raid du Village F ne les a pas libérés. */
export interface Occupation {
  mission: VfMissionId
  /** L'arène que `chief` a prise au professeur, dans les villages qui en ont une. */
  arena?: string
  chief: Character
  /** Les deux fascistes qui traînent avec le chef. */
  thugs: Character[]
  reward: Liberation
}

export const occupations: Partial<Record<VillageZoneId, Occupation>> = {
  'village-veaux-du-gland': {
    mission: 'veaux',
    chief: { id: 'pascal-proute', name: 'Pascal Proute', gender: 'male' },
    thugs: [
      { id: 'nadine-moranus', name: 'Nadine Moranus', gender: 'female' },
      { id: 'eric-zemmerde', name: 'Éric Zemmerde', gender: 'male' },
    ],
    reward: 'dollars',
  },
  'village-boule': {
    mission: 'boule',
    arena: 'arena20',
    chief: { id: 'eric-zemmerde', name: 'Éric Zemmerde', gender: 'male' },
    thugs: [
      { id: 'marine-lahaine', name: 'Marine Lahaine', gender: 'female' },
      { id: 'francois-filou', name: 'François Filou', gender: 'male' },
    ],
    reward: 'xp',
  },
  'village-paume': {
    mission: 'paume',
    arena: 'arena40',
    chief: { id: 'jordan-bavardella', name: 'Jordan Bavardella', gender: 'male' },
    thugs: [
      { id: 'pascal-proute', name: 'Pascal Proute', gender: 'male' },
      { id: 'thais-descufion', name: 'Thaïs d\'Escufion', gender: 'female' },
    ],
    reward: 'shop',
  },
  'village-caca-boudin': {
    mission: 'caca',
    chief: { id: 'marine-lahaine', name: 'Marine Lahaine', gender: 'female' },
    thugs: [
      { id: 'jordan-bavardella', name: 'Jordan Bavardella', gender: 'male' },
      { id: 'jk-ralwing', name: 'J.K. Râlwing', gender: 'female' },
    ],
    reward: 'eggs',
  },
  'village-cassos-land': {
    mission: 'cassos',
    arena: 'arena60',
    chief: { id: 'etron-muscle', name: 'Étron Muscle', gender: 'male' },
    thugs: [
      {
        id: 'vincent-volore',
        name: 'Vincent Volloré',
        gender: 'male',
        icon: 'i-carbon-money',
      },
      { id: 'alice-cordonbleu', name: 'Alice Cordonbleu', gender: 'female' },
    ],
    reward: 'breeding',
  },
  'village-clitoland': {
    mission: 'clito',
    arena: 'arena80',
    chief: { id: 'androu-tarte', name: 'Androu Tarte', gender: 'male' },
    thugs: [
      { id: 'alice-cordonbleu', name: 'Alice Cordonbleu', gender: 'female' },
      { id: 'thais-descufion', name: 'Thaïs d\'Escufion', gender: 'female' },
    ],
    reward: 'dojo',
  },
  'village-giga-schlag': {
    mission: 'giga',
    chief: { id: 'donald-trompe', name: 'Donald Trompe', gender: 'male' },
    thugs: [
      { id: 'vladimir-putain', name: 'Vladimir Putain', gender: 'male' },
      { id: 'etron-muscle', name: 'Étron Muscle', gender: 'male' },
    ],
    reward: 'shlagpur',
  },
}

export const OCCUPATION_POSTERS = ['clean', 'chief', 'level', 'before'] as const
