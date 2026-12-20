/**
 * Données structurées schema.org décrivant le jeu (VideoGame + WebApplication).
 *
 * Injectées dans le HTML pré-rendu par `ssgOptions.onPageRendered` (voir vite.config.ts) :
 * le rendu SSG réécrit le contenu des balises `<script>` du head, ce qui les vide.
 *
 * @param siteUrl URL absolue du site, sans slash final.
 * @param name Nom affiché du jeu.
 * @param description Description localisée.
 * @param url URL absolue de la page décrite.
 */
export function buildGameJsonLd(siteUrl: string, name: string, description: string, url: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': ['VideoGame', 'WebApplication'],
    'name': name,
    description,
    url,
    'image': `${siteUrl}/thumbnail.jpg`,
    'inLanguage': ['fr', 'en'],
    'applicationCategory': 'GameApplication',
    'genre': ['Idle', 'Monster collecting', 'Parody'],
    'operatingSystem': 'Any',
    'browserRequirements': 'Requires JavaScript',
    'playMode': 'SinglePlayer',
    'isAccessibleForFree': true,
    'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'EUR' },
    'author': { '@type': 'Person', 'name': 'Aife', 'url': 'https://twitter.com/AifeTV' },
  }
}
