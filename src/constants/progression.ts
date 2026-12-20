/**
 * Plafonds de progression. Tant que l'anomalie n'a pas frappé, les Shlagémons
 * plafonnent au niveau 100 et à la rareté 100 ; une fois l'anomalie active
 * (Shlagédex complet), ils montent jusqu'à 200 / 200.
 */
export const BASE_MAX_LEVEL = 100
export const ANOMALY_MAX_LEVEL = 200
export const BASE_MAX_RARITY = 100
export const ANOMALY_MAX_RARITY = 200

/** Rareté de départ par défaut de la « finition » du Croa de l'espace (capture tout doublon jusqu'à la rareté max). */
export const DEFAULT_FINISH_THRESHOLD = 190

/** Niveaux perdus par point de rareté gagné, hors anomalie (règle historique). */
export const RARITY_LEVEL_LOSS_BASE = 1
/**
 * Niveaux perdus par point de rareté gagné pendant l'anomalie. Les niveaux se
 * regagnent en un seul combat contre un ennemi haut niveau : la perte reste
 * donc légère, sinon passer de 100 à 200 de rareté coûterait 100 niveaux.
 */
export const RARITY_LEVEL_LOSS_ANOMALY = 0.2

/** Niveau au-delà duquel l'ennemi ne peut jamais tuer en moins de `MIN_HITS_TO_DIE` coups. */
export const GUARD_MIN_LEVEL = 100
export const MIN_HITS_TO_DIE = 3
