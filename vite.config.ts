import path from 'node:path'
import process from 'node:process'
import VueI18n from '@intlify/unplugin-vue-i18n/vite'
import Shiki from '@shikijs/markdown-it'
import { unheadVueComposablesImports } from '@unhead/vue'
import Vue from '@vitejs/plugin-vue'
import LinkAttributes from 'markdown-it-link-attributes'
import Unocss from 'unocss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import VueMacros from 'unplugin-vue-macros/vite'
import Markdown from 'unplugin-vue-markdown/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import VueDevTools from 'vite-plugin-vue-devtools'
import Layouts from 'vite-plugin-vue-layouts'
import { writeOtaManifest } from './scripts/apk/bundle.mjs'
import generateSitemap from './scripts/generate-sitemap/generate-sitemap.ts'
import { SITE_URL } from './src/constants/site.ts'
import { manifest } from './src/pwa/manifest.ts'
import { localizedRoutes } from './src/router/localizedRoutes.ts'
import { buildGameJsonLd } from './src/utils/seo-jsonld.ts'
import 'vitest/config'

function getAllLocalizedPaths(): string[] {
  return [
    '/',
    ...localizedRoutes.flatMap(route => Object.values(route.paths)),
  ]
}

/** Identifie ce build : l'appli Android compare le sien à celui du site pour se mettre à jour. */
const BUILD_TIME = new Date().toISOString()

/**
 * Une page HTML reçue à la place d'un fichier ne doit jamais entrer en cache.
 * La fonction est recopiée telle quelle dans le service worker : elle ne peut rien utiliser d'extérieur.
 */
const rejectHtmlPlugin = {
  cacheWillUpdate: async ({ response }: { response: Response }) =>
    (response.status === 200 || response.status === 0) && !response.headers.get('content-type')?.includes('text/html')
      ? response
      : null,
}

export default defineConfig({
  define: {
    __BUILD_TIME__: JSON.stringify(BUILD_TIME),
  },
  resolve: {
    alias: {
      '~/': `${path.resolve(import.meta.dirname, 'src')}/`,
    },
  },

  plugins: [
    VueMacros({
      plugins: {
        vue: Vue({
          include: [/\.vue$/, /\.md$/],
        }),
      },
    }),

    // https://github.com/JohnCampionJr/vite-plugin-vue-layouts
    Layouts(),

    // https://github.com/antfu/unplugin-auto-import
    AutoImport({
      include: [
        /\.[jt]sx?$/,
        /\.vue$/,
        /\.vue\?vue/,
        /\.md$/,
      ],
      imports: [
        'vue',
        'vue-i18n',
        '@vueuse/core',
        unheadVueComposablesImports,
        'vue-router',
      ],
      dts: 'src/auto-imports.d.ts',
      dirs: [
        'src/composables',
        'src/stores',
      ],
      vueTemplate: true,
    }),

    // https://github.com/antfu/unplugin-vue-components
    Components({
      // allow auto load markdown components under `./src/components/`
      extensions: ['vue', 'md'],
      // allow auto import and register components used in markdown
      include: [/\.vue$/, /\.vue\?vue/, /\.md$/],
      dts: 'src/components.d.ts',
      directoryAsNamespace: true,
    }),

    // https://github.com/antfu/unocss
    // see uno.config.ts for config
    Unocss(),

    // https://github.com/unplugin/unplugin-vue-markdown
    // Don't need this? Try vitesse-lite: https://github.com/antfu/vitesse-lite
    Markdown({
      wrapperClasses: 'prose prose-sm m-auto text-left',
      headEnabled: true,
      async markdownItSetup(md) {
        md.use(LinkAttributes, {
          matcher: (link: string) => /^https?:\/\//.test(link),
          attrs: {
            target: '_blank',
            rel: 'noopener',
          },
        })
        md.use(await Shiki({
          defaultColor: false,
          themes: {
            light: 'vitesse-light',
            dark: 'vitesse-dark',
          },
        }))
      },
    }),

    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.png'],

      manifest,
      manifestFilename: 'manifest.webmanifest',

      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,svg,png,jpg,jpeg,webp,avif,woff2}'],
        // Les illustrations volumineuses (Shlagémons, personnages, carte, icônes) et tous les sons
        // ne sont pas pré-cachés : ils passent par le cache à l'usage (runtimeCaching ci-dessous),
        // ce qui évite de télécharger des dizaines de Mo à l'installation du service worker.
        globIgnores: [
          'shlagemons/**',
          'characters/**',
          'map/**',
          'anomaly/**',
          'icons/**',
          'audio/**',
          'screenshots/**',
          // SVG volumineux (tracés vectoriels de plusieurs Mo) : chargés à la demande.
          'favicon*.svg',
          'safari-pinned-tab.svg',
          'logo.svg',
        ],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'image',
            handler: 'CacheFirst',
            options: {
              cacheName: 'images',
              expiration: {
                maxEntries: 1500,
                maxAgeSeconds: 60 * 60 * 24 * 60, // 60 jours
              },
              plugins: [rejectHtmlPlugin],
            },
          },
          {
            urlPattern: ({ request }) => request.destination === 'audio',
            handler: 'CacheFirst',
            options: {
              // À renommer quand des sons changent sans changer de nom.
              cacheName: 'audio-v2',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 60, // 60 jours
              },
              plugins: [rejectHtmlPlugin],
            },
          },
          {
            urlPattern: ({ url }) => url.origin === globalThis.location.origin,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'static-assets',
              plugins: [rejectHtmlPlugin],
            },
          },
        ],
      },
    }),
    // https://github.com/intlify/bundle-tools/tree/main/packages/unplugin-vue-i18n
    VueI18n({
      runtimeOnly: true,
      compositionOnly: true,
      fullInstall: true,
      include: [
        path.resolve(import.meta.dirname, 'locales/**'),
      ],
    }),

    // https://github.com/webfansplz/vite-plugin-vue-devtools
    // Opt-in (`VUE_DEVTOOLS=1 pnpm dev`) : le plugin plante actuellement le
    // serveur Vite 8 (vite-plugin-inspect) et est inutile sous Vitest.
    ...(process.env.VITEST || !process.env.VUE_DEVTOOLS
      ? []
      : [
          VueDevTools(),
        ]),
  ],

  build: {
    // Nouvelle adresse pour tous les fichiers : les navigateurs qui gardent une page HTML sous
    // une ancienne adresse de `/assets/` repartent sur des fichiers sains.
    assetsDir: 'assets/v2',
    // Les gros chunks sont connus : données du jeu (~1,7 Mo) et textes fr/en (~1 Mo chacun).
    // Au-delà, l'avertissement signale une vraie dérive.
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      // Simple bilan des temps passés dans les plugins, sans action à mener.
      checks: {
        pluginTimings: false,
      },
      output: {
        // Bibliothèques lourdes et rarement utilisées au démarrage : chunks séparés,
        // mis en cache indépendamment du code applicatif.
        manualChunks(id: string) {
          if (!id.includes('node_modules'))
            return undefined
          if (id.includes('/three/') || id.includes('/postprocessing/'))
            return 'vendor-three'
          if (id.includes('/leaflet/'))
            return 'vendor-leaflet'
          if (id.includes('/howler/'))
            return 'vendor-howler'
          return undefined
        },
      },
    },
  },

  // https://github.com/vitest-dev/vitest
  test: {
    include: ['test/**/*.test.ts', 'src/**/*.spec.ts'],
    environment: 'jsdom',
    setupFiles: 'test/setup.ts',
  },

  // https://github.com/antfu/vite-ssg
  ssgOptions: {
    script: 'async',
    formatting: 'minify',
    beastiesOptions: {
      reduceInlineStyles: false,
    },
    // Séquentiel : l'instance i18n est partagée (singleton), un rendu concurrent mélangerait fr/en.
    concurrency: 1,
    includedRoutes: getAllLocalizedPaths,
    // JSON-LD (VideoGame) sur l'accueil et la page de jeu, à partir des balises déjà rendues.
    onPageRendered(route, html) {
      const isGame = /^\/(?:fr|en)(?:\/(?:jouer|play))?$/.test(route) || route === '/'
      if (!isGame)
        return html
      const content = (re: RegExp) => re.exec(html)?.[1] ?? ''
      const description = content(/<meta name="description" content="([^"]*)"/)
      const canonical = content(/<link rel="canonical" href="([^"]*)"/)
      const json = JSON.stringify(buildGameJsonLd(SITE_URL, 'Shlagémon', description.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, '\''), canonical))
        .replace(/</g, '\\u003c')
      return html.replace('</head>', `<script type="application/ld+json">${json}</script></head>`)
    },
    onFinished() {
      generateSitemap({
        outDir: 'dist',
        hostname: SITE_URL,
      })
      writeOtaManifest('dist', Date.parse(BUILD_TIME))
    },
  },

  ssr: {
    // TODO: workaround until they support native ESM
    noExternal: ['workbox-window', /vue-i18n/],
  },
})
