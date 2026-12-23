import process from 'node:process'
import {
  createLocalFontProcessor,
} from '@unocss/preset-web-fonts/local'
import { presetWind3 } from '@unocss/preset-wind3'

import {
  defineConfig,
  presetAttributify,
  presetIcons,
  presetTypography,
  presetWebFonts,
  transformerDirectives,
  transformerVariantGroup,
} from 'unocss'
import { SHLAG_ICONS } from './src/constants/shlagIcons'

const isVitest = !!process.env.VITEST

/** Une variable CSS « r g b » (voir `src/styles/palettes.css`) lisible avec opacité. */
const brandVar = (name: string) => `rgb(var(--brand-${name}) / <alpha-value>)`

/**
 * Couleur de marque : l'échelle 50-950 vient de la palette active
 * (`<html data-palette>`), jamais d'une teinte écrite en dur.
 * - `brand` : fond d'une action principale ; `brand-on` : texte posé dessus ;
 * - `brand-ink` : texte / icône / lien de marque, lisible en clair et en sombre.
 */
const brand = {
  ...Object.fromEntries(
    [
      50,
      100,
      200,
      300,
      400,
      500,
      600,
      700,
      800,
      900,
      950,
    ].map(step => [
      step,
      brandVar(String(step)),
    ]),
  ),
  DEFAULT: brandVar('solid'),
  on: brandVar('on'),
  ink: brandVar('ink'),
}

export default defineConfig({
  theme: {
    colors: { brand },
  },
  shortcuts: [
    ['flex-center', 'flex justify-center items-center'],
    // Dynamic viewport height with safe area handling
    // Hauteur "avec barre" par défaut (svh), puis on autorise dvh sur écrans plus grands
    ['app-root', 'min-h-[100svh] md:min-h-[100dvh] flex flex-col overflow-hidden'],

    // Safe areas (iOS)
    ['safe-top', 'pt-[env(safe-area-inset-top)]'],
    ['safe-bottom', 'pb-[env(safe-area-inset-bottom)]'],
  ],
  presets: [
    presetWind3(),
    presetAttributify(),
    presetIcons({
      scale: 1.2,
      collections: { shlag: SHLAG_ICONS },
    }),
    presetTypography(),
    presetWebFonts(
      isVitest
        ? { provider: 'none', inlineImports: false }
        : {
            fonts: {
              sans: 'DM Sans',
              serif: 'DM Serif Display',
              mono: 'DM Mono',
            },
            processors: createLocalFontProcessor(),
          },
    ),
  ],
  transformers: [
    transformerDirectives(),
    transformerVariantGroup(),
  ],
  content: {
    pipeline: {
      include: [
        // default patterns
        /\.(vue|svelte|[jt]sx|vine\.ts|mdx?|astro|elm|php|phtml|html)($|\?)/,
        // allow scanning of all JS/TS files
        'src/**/*.{js,ts}',
      ],
    },
  },
  safelist: 'prose prose-sm m-auto text-left'.split(' '),
})
