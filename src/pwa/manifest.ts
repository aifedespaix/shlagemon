import type { ManifestOptions } from 'vite-plugin-pwa'
import { SURFACE_COLOR } from '../constants/themeColor.ts'

export const manifest = {
  id: '/',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  display_override: ['window-controls-overlay', 'standalone'],
  launch_handler: { client_mode: 'navigate-existing' },
  orientation: 'any',
  theme_color: SURFACE_COLOR.light,
  background_color: SURFACE_COLOR.light,
  edge_side_panel: { preferred_width: 400 },

  name: 'Shlagémon',
  short_name: 'Shlagémon',
  description: 'Catch all the Shlagemons before they rot the whole world.',

  lang: 'en',
  dir: 'ltr',

  icons: [
    {
      src: '/pwa-64x64.png',
      sizes: '64x64',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-192x192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/maskable_icon_x192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'maskable',
    },
    {
      src: '/maskable_icon_x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],

  screenshots: [
    {
      src: '/screenshots/wide-combat.jpg',
      sizes: '1280x720',
      type: 'image/jpeg',
      form_factor: 'wide',
      label: 'Combat et capture',
    },
    {
      src: '/screenshots/wide-map.jpg',
      sizes: '1280x720',
      type: 'image/jpeg',
      form_factor: 'wide',
      label: 'Carte du monde',
    },
    {
      src: '/screenshots/wide-detail.jpg',
      sizes: '1280x720',
      type: 'image/jpeg',
      form_factor: 'wide',
      label: 'Fiche détaillée d’un Shlagémon',
    },
    {
      src: '/screenshots/wide-village.jpg',
      sizes: '1280x720',
      type: 'image/jpeg',
      form_factor: 'wide',
      label: 'Village et ses lieux',
    },
    {
      src: '/screenshots/narrow-combat.jpg',
      sizes: '720x1280',
      type: 'image/jpeg',
      form_factor: 'narrow',
      label: 'Combat et capture',
    },
    {
      src: '/screenshots/narrow-map.jpg',
      sizes: '720x1280',
      type: 'image/jpeg',
      form_factor: 'narrow',
      label: 'Carte du monde',
    },
    {
      src: '/screenshots/narrow-dex.jpg',
      sizes: '720x1280',
      type: 'image/jpeg',
      form_factor: 'narrow',
      label: 'Shlagédex',
    },
    {
      src: '/screenshots/narrow-detail.jpg',
      sizes: '720x1280',
      type: 'image/jpeg',
      form_factor: 'narrow',
      label: 'Fiche détaillée d’un Shlagémon',
    },
  ],

  handle_links: 'auto',
  protocol_handlers: [],
  categories: ['games', 'idle', 'strategy'],

  file_handlers: [
    {
      action: '/save/import',
      accept: {
        'application/x-shlag': ['.shlag'],
      },
    },
  ],
} satisfies Partial<ManifestOptions>
