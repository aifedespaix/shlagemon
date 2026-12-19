import type { BallId } from '~/data/items/shlageball'

/** Couleurs de l'icône SVG : `top` pour la moitié haute, `bottom` pour la moitié basse. */
export interface BallColors {
  top: string
  bottom: string
}

/**
 * Source UNIQUE de l'apparence d'une ball (couleur de chaque moitié). Tout
 * affichage de ball passe par `BallIcon` (ou `ItemVisual`), jamais par une teinte
 * codée à la main. Un test vérifie que chaque ball du jeu a son entrée.
 */
export const ballColors: Record<BallId, BallColors> = {
  'shlageball': { top: '#a9532d', bottom: '#e3d09c' },
  'super-shlageball': { top: '#3f8a4a', bottom: '#d6e6b4' },
  'hyper-shlageball': { top: '#4a5fb8', bottom: '#d3d8ee' },
  'master-shlag': { top: '#a0409a', bottom: '#ecd0e8' },
}

/** L'identifiant désigne-t-il une ball (donc un visuel `BallIcon`) ? */
export function isBallId(id: string): id is BallId {
  return id in ballColors
}
