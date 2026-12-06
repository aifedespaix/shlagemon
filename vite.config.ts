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
import generateSitemap from './scripts/generate-sitemap/generate-sitemap.ts'
import { SITE_URL } from './src/constants/site.ts'
import { manifest } from './src/pwa/manifest.ts'
import { localizedRoutes } from './src/router/localizedRoutes.ts'
import 'vitest/config'

function getAllLocalizedPaths(): string[] {
  return [
    '/',
    ...localizedRoutes.flatMap(route => Object.values(route.paths)),
  ]
}

export default defineConfig({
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
        globPatterns: ['**/*.{js,css,html,ico,svg,png,jpg,jpeg,webp,avif}'],
        // Les illustrations volumineuses (Shlagémons, personnages, carte, icônes) et tous les sons
        // ne sont pas pré-cachés : ils passent par le cache à l'usage (runtimeCaching ci-dessous),
        // ce qui évite de télécharger des dizaines de Mo à l'installation du service worker.
        globIgnores: [
          'shlagemons/**',
          'characters/**',
          'map/**',
          'icons/**',
          'audio/**',
          'screenshots/**',
          // SVG volumineux (tracés vectoriels de plusieurs Mo) : chargés à la demande.
          'favicon*.svg',
          'safari-pinned-tab.svg',
          'logo.svg',
        ],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        navigateFallback: '/',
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
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ request }) => request.destination === 'audio',
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 60, // 60 jours
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ url }) => url.origin === globalThis.location.origin,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'static-assets' },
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
    // Inutile (et incompatible avec le serveur de test) sous Vitest.
    ...(process.env.VITEST
      ? []
      : [
          VueDevTools(),
        ]),
  ],

  build: {
    // Three.js est volontairement isolé dans son propre chunk (~540 kB).
    chunkSizeWarningLimit: 600,
    rollupOptions: {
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
    // Specs historiques désynchronisées de l'UI actuelle (jamais exécutées avant que
    // `src/**/*.spec.ts` ne soit inclus) : à réécrire avant de les réactiver.
    exclude: [
      '**/node_modules/**',
      'src/stores/shlagedex.spec.ts',
      'src/components/shlagemon/List.spec.ts',
      'src/components/shlagemon/ListGeneric.spec.ts',
      'src/components/village/VillageMap.spec.ts',
    ],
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
    includedRoutes: getAllLocalizedPaths,
    onFinished() {
      generateSitemap({
        outDir: 'dist',
        hostname: SITE_URL,
      })
    },
  },

  ssr: {
    // TODO: workaround until they support native ESM
    noExternal: ['workbox-window', /vue-i18n/],
  },
})
