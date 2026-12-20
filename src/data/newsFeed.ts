import type { Locale } from '~/constants/locales'
import { defaultLocale } from '~/constants/locales'
import { news as manualNews } from './news'
import generated from './news.generated.json'

export interface NewsItem {
  key: string
  date: string
  kind: 'feat' | 'fix'
  title: string
  text?: string
}

interface GeneratedText { title: string, text?: string }
interface GeneratedEntry {
  hash: string
  date: string
  kind: 'feat' | 'fix'
  fr: GeneratedText
  en?: GeneratedText
}

/**
 * Nouveautés de l'accueil : textes écrits à la main (`news.ts`, historique) puis
 * ceux générés depuis les commits (`news.generated.json`, voir scripts/generate-news).
 * Un texte absent en anglais retombe sur le français.
 */
export function getNewsFeed(locale: string): NewsItem[] {
  const lang: Locale = (locale in manualNews[0].title
    ? locale
    : defaultLocale) as Locale
  const manual: NewsItem[] = manualNews.map(e => ({
    key: `m-${e.date}-${e.title.fr}`,
    date: e.date,
    kind: 'feat',
    title: e.title[lang],
    text: e.text[lang],
  }))
  const auto: NewsItem[] = (generated as GeneratedEntry[]).map((e) => {
    const t = (lang === 'fr'
      ? e.fr
      : e.en ?? e.fr)
    return {
      key: `g-${e.hash}`,
      date: e.date,
      kind: e.kind,
      title: t.title,
      text: t.text,
    }
  })
  return [
    ...auto,
    ...manual,
  ].sort((a, b) => b.date.localeCompare(a.date))
}
