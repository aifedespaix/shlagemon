import type { WalkSpot } from './walk'

/** Ce que l'île retient d'une visite à l'autre, le temps de la session. */
export const islandMemory: {
  /** Le lieu d'où l'on revient. */
  cameFrom: WalkSpot | ''
  /** Où le Shlagémon s'est arrêté ; `null` à la première visite. */
  stood: WalkSpot | null
  /** Les fanions déjà hissés. */
  flown: Set<string> | null
} = { cameFrom: '', stood: null, flown: null }
