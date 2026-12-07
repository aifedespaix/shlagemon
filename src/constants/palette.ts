/**
 * Palettes de couleur de marque. Les échelles sont définies dans
 * `src/styles/palettes.css`, généré par `scripts/generate-palettes.mjs`.
 */
export const PALETTE_IDS = ['magenta', 'violet', 'gold', 'teal'] as const

export type PaletteId = (typeof PALETTE_IDS)[number]

/** Palette appliquée tant que le joueur n'en a pas choisi une autre. */
export const DEFAULT_PALETTE: PaletteId = 'magenta'

/** Couleur du bouton plein en thème clair, utilisée pour la barre du navigateur. */
export const PALETTE_THEME_COLOR: Record<PaletteId, string> = {
  magenta: '#cb2496',
  violet: '#8458dd',
  gold: '#cca71e',
  teal: '#52c0b3',
}

export function isPaletteId(value: unknown): value is PaletteId {
  return typeof value === 'string' && (PALETTE_IDS as readonly string[]).includes(value)
}
