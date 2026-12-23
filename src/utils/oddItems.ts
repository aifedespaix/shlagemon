/** Effets des objets qui changent la façon de jouer. */

/** Chaussette fétiche : +0,5 % de dégâts par point de fatigue (jusqu'à +50 %). */
export function sockBonus(fatigue: number): number {
  return 1 + Math.min(100, Math.max(0, fatigue)) / 200
}

export const WALKIE_CHANCE = 0.2
export const WALKIE_RATIO = 0.6

/** Talkie-walkie : dégâts ajoutés par le renfort (0 s'il ne vient pas). */
export function walkieAssist(damage: number, roll: number): number {
  return roll < WALKIE_CHANCE
    ? Math.round(damage * WALKIE_RATIO)
    : 0
}

/** Ticket de tiercé : le butin de dresseur est doublé, ou perdu. */
export function tierceFactor(roll: number): 0 | 2 {
  return roll < 0.5
    ? 0
    : 2
}
