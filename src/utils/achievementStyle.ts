import type { AchievementCategory } from '~/utils/achievementMeta'

/**
 * Glyphe et couleur de chaque catégorie de succès. Les classes d'icônes sont
 * écrites en toutes lettres pour qu'UnoCSS les voie.
 */
export const achievementCategoryStyle: Record<AchievementCategory, { icon: string, color: string }> = {
  combat: { icon: 'i-mdi-sword-cross', color: '#e5484d' },
  capture: { icon: 'i-mdi-pokeball', color: '#3b82f6' },
  collection: { icon: 'i-mdi-book-open-page-variant', color: '#8b5cf6' },
  progress: { icon: 'i-carbon-chart-line', color: '#22a06b' },
  economy: { icon: 'i-carbon-money', color: '#d99a1e' },
  zone: { icon: 'i-mdi-map-marker', color: '#0ea5a4' },
  king: { icon: 'i-mdi-crown', color: '#f97316' },
  misc: { icon: 'i-carbon-game-console', color: '#ec4899' },
}

/** Couleur CSS de la boîte offerte, selon son niveau. */
export function achievementBoxColor(tier: string): string {
  return `var(--ach-box-${tier})`
}
