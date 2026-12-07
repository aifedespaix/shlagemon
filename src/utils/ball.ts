import type { BallId } from '~/data/items/shlageball'

export const ballHues: Record<BallId, string> = {
  'shlageball': '0deg',
  'super-shlageball': '120deg',
  'hyper-shlageball': '240deg',
  'master-shlag': '300deg',
}

/** Couleurs de l'icône SVG : `top` pour la moitié haute, `bottom` pour la moitié basse. */
export interface BallColors {
  top: string
  bottom: string
}

/** Couleur de chaque ball pour `BallIcon` (remplace peu à peu `ballHues`). */
export const ballColors: Record<BallId, BallColors> = {
  'shlageball': { top: '#a9532d', bottom: '#e3d09c' },
  'super-shlageball': { top: '#3f8a4a', bottom: '#d6e6b4' },
  'hyper-shlageball': { top: '#4a5fb8', bottom: '#d3d8ee' },
  'master-shlag': { top: '#a0409a', bottom: '#ecd0e8' },
}
