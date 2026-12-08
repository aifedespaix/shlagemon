import type { Locale } from '~/constants/locales'

export interface NewsEntry {
  /** Date ISO (AAAA-MM-JJ). */
  date: string
  title: Record<Locale, string>
  text: Record<Locale, string>
}

/**
 * Nouveautés affichées sur la page d'accueil, de la plus récente à la plus ancienne.
 * À compléter à la main à chaque mise à jour notable.
 */
export const news: NewsEntry[] = [
  {
    date: '2026-12-08',
    title: { fr: 'Une vraie page d\'accueil', en: 'A proper home page' },
    text: {
      fr: 'Le jeu s\'ouvre maintenant sur un écran d\'accueil : continue ta partie en un tap, ou recommence à zéro.',
      en: 'The game now opens on a home screen: resume your game in one tap, or start over.',
    },
  },
  {
    date: '2026-12-07',
    title: { fr: 'Nouvelle couleur de marque', en: 'New brand color' },
    text: {
      fr: 'Violet par défaut, avec un sélecteur de palette dans Paramètres > Affichage.',
      en: 'Purple by default, with a palette picker in Settings > Display.',
    },
  },
  {
    date: '2026-12-07',
    title: { fr: 'Paramètres et audio refaits', en: 'Settings and audio redesigned' },
    text: {
      fr: 'Une modale Paramètres par sections et une fenêtre audio plus simple, pensées pour mobile.',
      en: 'A sectioned Settings modal and a simpler audio window, designed for mobile.',
    },
  },
  {
    date: '2026-12-07',
    title: { fr: 'Combat plus lisible', en: 'Clearer battles' },
    text: {
      fr: 'Balls sous la carte ennemie, conseil de capture plus discret et barre du bas repliable sur mobile.',
      en: 'Balls under the enemy card, a quieter capture hint and a collapsible bottom bar on mobile.',
    },
  },
]
