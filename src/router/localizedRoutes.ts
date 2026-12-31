export type LocalizedRouteName = 'home' | 'play' | 'shlagedex' | 'privacy-policy' | 'save-import'

export interface LocalizedRoute {
  /**
   * Unique route name without locale suffix.
   */
  name: LocalizedRouteName
  /**
   * Path mapping per locale. Must contain an entry for each available locale.
   */
  paths: Record<string, string>
  /**
   * Optional i18n key used for the page title meta.
   */
  i18nKey?: string
  /**
   * Optional layout name to use for this route.
   */
  layout?: string
  /**
   * Page technique à exclure du sitemap et des moteurs de recherche.
   */
  noindex?: boolean
}

/**
 * List of localized routes used to build the Vue Router configuration.
 *
 * No `.vue` import here: `vite.config.ts` reads this file for the paths and cannot resolve them.
 * The component of each route is declared in `./index.ts`.
 */
export const localizedRoutes: LocalizedRoute[] = [
  {
    name: 'home',
    paths: {
      fr: '/fr',
      en: '/en',
    },
    i18nKey: 'pages.home.title',
    layout: 'empty',
  },
  {
    name: 'play',
    paths: {
      fr: '/fr/jouer',
      en: '/en/play',
    },
    i18nKey: 'pages.index.title',
    layout: 'empty',
  },
  {
    name: 'shlagedex',
    paths: {
      fr: '/fr/shlagedex',
      en: '/en/shlagedex',
    },
    i18nKey: 'pages.shlagedex.title',
    layout: 'default',
  },
  {
    name: 'privacy-policy',
    paths: {
      fr: '/fr/politique-de-confidentialite',
      en: '/en/privacy-policy',
    },
    i18nKey: 'pages.privacy-policy.title',
    layout: 'default',
  },
  {
    name: 'save-import',
    paths: {
      fr: '/fr/sauvegarde/importer',
      en: '/en/save/import',
    },
    layout: 'empty',
    noindex: true,
  },
]
export default localizedRoutes
