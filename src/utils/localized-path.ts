import type { Locale } from '~/constants/locales'
import { defaultLocale } from '~/constants/locales'
import { localizedRoutes } from '~/router/localizedRoutes'

/**
 * Résout le chemin localisé d'une route par son nom de base (`home`, `play`…).
 *
 * @param name - Nom de la route sans préfixe de langue.
 * @param locale - Langue voulue.
 * @returns Le chemin de la langue demandée, sinon celui de la langue par défaut, sinon `/`.
 */
export function localizedPath(name: string, locale: Locale | string): string {
  const entry = localizedRoutes.find(route => route.name === name)
  return entry?.paths[locale] ?? entry?.paths[defaultLocale] ?? '/'
}
