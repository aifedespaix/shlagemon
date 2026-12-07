import type { TypeName } from '~/type/shlagemonType'

/**
 * Icône UnoCSS de chaque type. Les classes sont écrites en toutes lettres
 * pour que le générateur d'icônes les détecte.
 */
export const typeIcons: Record<TypeName, string> = {
  normal: 'i-game-icons-circle',
  feu: 'i-game-icons-fire',
  eau: 'i-game-icons-water-drop',
  plante: 'i-game-icons-oak-leaf',
  roche: 'i-game-icons-rock',
  electrique: 'i-carbon-flash-filled',
  vol: 'i-game-icons-feather',
  combat: 'i-game-icons-fist',
  spectre: 'i-game-icons-ghost',
  darksasuke: 'i-game-icons-ninja-mask',
  psy: 'i-game-icons-brain',
  poison: 'i-game-icons-poison-bottle',
  metal: 'i-game-icons-anvil',
  sol: 'i-game-icons-mountains',
  fee: 'i-game-icons-fairy-wings',
  dragon: 'i-game-icons-dragon-head',
  glace: 'i-game-icons-snowflake-1',
  insecte: 'i-game-icons-ant',
}
