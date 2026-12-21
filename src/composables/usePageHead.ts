import type { MaybeRefOrGetter } from 'vue'
import { unref } from 'vue'
import { SITE_URL } from '~/constants/site'
import { SURFACE_COLOR } from '~/constants/themeColor'

/** Locale -> valeur Open Graph (`ll_CC`). */
const OG_LOCALES: Record<string, string> = { fr: 'fr_FR', en: 'en_US' }
const ogLocale = (locale: string): string => OG_LOCALES[locale] ?? locale

/** Rend une URL absolue (obligatoire pour og:image / twitter:image). */
function absoluteUrl(url: string): string {
  return /^https?:\/\//.test(url)
    ? url
    : `${SITE_URL}${url.startsWith('/')
      ? ''
      : '/'}${url}`
}

/**
 * Options for the {@link usePageHead} composable.
 */
export interface PageHeadOptions {
  /** Page title displayed in the browser tab and metadata. */
  title?: MaybeRefOrGetter<string>
  /** Description used in SEO and social cards. */
  description?: MaybeRefOrGetter<string>
  /** Optional image URL for social previews. */
  image?: MaybeRefOrGetter<string>
  /** Comma separated keywords for search engines. */
  keywords?: MaybeRefOrGetter<string>
  /** Exclut la page des moteurs de recherche (pages techniques). */
  noindex?: MaybeRefOrGetter<boolean>
}

/**
 * Configure SEO and social metadata for a page.
 *
 * This composable applies sensible defaults using global translations and can
 * be overridden per page by providing {@link PageHeadOptions}.
 */
export function usePageHead(options: PageHeadOptions = {}) {
  const { t } = useI18n()
  const seoHead = useSeoHead()

  const DEFAULT_IMAGE
    = '/thumbnail.jpg'

  useHead(() => {
    const title = unref(options.title) ?? t('App.title')
    const description = unref(options.description) ?? t('App.description')
    const image = absoluteUrl(unref(options.image) ?? DEFAULT_IMAGE)
    const keywords = unref(options.keywords)
    const noindex = unref(options.noindex) ?? false
    const currentLocale = seoHead.currentLocale.value
    const alternateLocales = seoHead.alternateLocales.value
    const ogLocaleMeta = [
      {
        property: 'og:locale',
        content: ogLocale(currentLocale),
      },
      ...alternateLocales.map(locale => ({
        property: 'og:locale:alternate',
        content: ogLocale(locale),
      })),
    ]

    return {
      title,
      meta: [
        { name: 'description', content: description },
        ...(keywords
          ? [
              { name: 'keywords', content: keywords },
            ]
          : []),
        {
          name: 'author',
          content: t('App.author'),
        },
        {
          name: 'theme-color',
          content: isDark.value ? SURFACE_COLOR.dark : SURFACE_COLOR.light,
        },
        {
          name: 'robots',
          content: noindex
            ? 'noindex,follow'
            : 'index,follow,max-image-preview:large',
        },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { property: 'og:type', content: 'website' },
        { property: 'og:url', content: seoHead.canonicalUrl.value },
        { property: 'og:image', content: image },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: title },
        { property: 'og:site_name', content: 'Shlagémon' },
        ...ogLocaleMeta,
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description },
        { name: 'twitter:image', content: image },
        { name: 'twitter:image:alt', content: title },
        { name: 'twitter:site', content: '@AifeTV' },
        { name: 'twitter:creator', content: '@AifeTV' },
      ],
      link: [
        {
          rel: 'icon',
          type: 'image/svg+xml',
          href: preferredDark.value ? '/favicon-dark.svg' : '/favicon.svg',
          key: 'favicon-svg',
        },
        {
          rel: 'icon',
          type: 'image/png',
          sizes: '48x48',
          href: '/favicon.png',
          key: 'favicon-png',
        },
        { rel: 'image_src', href: image, key: 'image-src' },
      ],
    }
  })
}

export default usePageHead
