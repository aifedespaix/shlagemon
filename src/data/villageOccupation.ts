import type { VfMissionId } from '~/data/villageF'
import type { Character } from '~/type/character'
import type { VillageZoneId } from '~/type/zone'

/**
 * Les villages occupés pendant l'anomalie, tant que le raid du Village F ne les
 * a pas libérés. Un village sans entrée ici n'a pas (encore) de décor d'occupation.
 */
export interface Occupation {
  mission: VfMissionId
  /** L'arène que `keeper` a prise au professeur. */
  arena: string
  keeper: Character
  /** Fascistes qui traînent dans le village, `at` = [lat, lng] sur sa carte. */
  thugs: { id: string, name: string, at: [number, number] }[]
  /** Affiches collées sur la carte ; les textes sont dans `villageOccupation.i18n.yml`. */
  posters: [number, number][]
}

export const occupations: Partial<Record<VillageZoneId, Occupation>> = {
  'village-paume': {
    mission: 'paume',
    arena: 'arena40',
    keeper: { id: 'jordan-bavardella', name: 'Jordan Bavardella', gender: 'male' },
    thugs: [
      {
        id: 'pascal-proute',
        name: 'Pascal Proute',
        at: [-110, 170],
      },
      {
        id: 'thais-descufion',
        name: 'Thaïs d\'Escufion',
        at: [-148, 142],
      },
      {
        id: 'eric-zemmerde',
        name: 'Éric Zemmerde',
        at: [-108, 124],
      },
    ],
    posters: [
      [-150, 112],
      [-118, 104],
      [-96, 160],
    ],
  },
}

export const OCCUPATION_POSTERS = ['clean', 'chief', 'level', 'before'] as const

/** Remise à vie à la boutique d'un village libéré. */
export const FREED_DISCOUNT = 0.2
