import type { AchievementCategory } from '~/utils/achievementMeta'

/**
 * Glyphe et couleur de chaque catégorie de succès. Les classes d'icônes sont
 * écrites en toutes lettres pour qu'UnoCSS les voie.
 */
export const achievementCategoryStyle: Record<AchievementCategory, { icon: string, color: string }> = {
  combat: { icon: 'i-mdi-sword-cross', color: 'var(--ach-cat-combat)' },
  capture: { icon: 'i-mdi-pokeball', color: 'var(--ach-cat-capture)' },
  collection: { icon: 'i-mdi-book-open-page-variant', color: 'var(--ach-cat-collection)' },
  progress: { icon: 'i-carbon-chart-line', color: 'var(--ach-cat-progress)' },
  economy: { icon: 'i-carbon-money', color: 'var(--ach-cat-economy)' },
  zone: { icon: 'i-mdi-map-marker', color: 'var(--ach-cat-zone)' },
  king: { icon: 'i-mdi-crown', color: 'var(--ach-cat-king)' },
  village: { icon: 'i-mdi-home-group', color: 'var(--ach-cat-village)' },
  pc: { icon: 'i-mdi-monitor', color: 'var(--ach-cat-pc)' },
  misc: { icon: 'i-carbon-game-console', color: 'var(--ach-cat-misc)' },
}

/** Couleur CSS de la boîte offerte, selon son niveau. */
export function achievementBoxColor(tier: string): string {
  return `var(--ach-box-${tier})`
}
