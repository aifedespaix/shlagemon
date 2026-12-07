/**
 * Génère `src/styles/palettes.css` : une échelle 50-950 par palette de marque,
 * calculée en OKLCH (luminosité perceptuelle régulière), plus les jetons
 * sémantiques clair / sombre (`solid`, `on`, `ink`).
 *
 * Usage : `node scripts/generate-palettes.mjs`
 * Pour ajouter une palette : l'ajouter à `PALETTES` (et à `src/constants/palette.ts`).
 */
import { writeFileSync } from 'node:fs'

const STEPS = [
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
]
const LIGHTNESS = [
  0.975,
  0.945,
  0.89,
  0.82,
  0.74,
  0.66,
  0.575,
  0.495,
  0.415,
  0.34,
  0.26,
]
const CHROMA = [
  0.12,
  0.22,
  0.4,
  0.62,
  0.85,
  1,
  0.97,
  0.86,
  0.72,
  0.58,
  0.42,
]

/** Teinte OKLCH et chroma maximal ; `darkOnSolid` force un texte sombre sur le bouton clair. */
const PALETTES = [
  { id: 'violet', hue: 295, chroma: 0.2 },
  { id: 'magenta', hue: 345, chroma: 0.23 },
  {
    id: 'gold',
    hue: 92,
    chroma: 0.17,
    darkOnSolid: true,
  },
  { id: 'teal', hue: 185, chroma: 0.12 },
]

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
function toLinear(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180)
  const b = C * Math.sin(h * Math.PI / 180)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ]
}
function gamma(x) {
  return x <= 0.0031308
    ? 12.92 * x
    : 1.055 * x ** (1 / 2.4) - 0.055
}
const inGamut = v => v.every(x => x >= -0.0005 && x <= 1.0005)
/** Convertit en sRGB en réduisant le chroma jusqu'à rester dans le gamut. */
function oklch(L, C, h) {
  let c = C
  let v = toLinear(L, c, h)
  while (!inGamut(v) && c > 0) {
    c -= 0.003
    v = toLinear(L, c, h)
  }
  return v.map(x => Math.round(clamp(gamma(clamp(x))) * 255))
}
function channelLum(value) {
  const c = value / 255
  return c <= 0.04045
    ? c / 12.92
    : ((c + 0.055) / 1.055) ** 2.4
}
const lum = ([r, g, b]) => 0.2126 * channelLum(r) + 0.7152 * channelLum(g) + 0.0722 * channelLum(b)
const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
const triplet = rgb => rgb.join(' ')
const hex = rgb => `#${rgb.map(x => x.toString(16).padStart(2, '0')).join('')}`

const WHITE = [255, 255, 255]
let css = `/* Fichier généré par scripts/generate-palettes.mjs : ne pas modifier à la main. */\n`
css += `/* Canaux « r g b » : UnoCSS compose l'opacité (bg-brand-500/15). */\n`

for (const p of PALETTES) {
  const scale = STEPS.map((_, i) => oklch(LIGHTNESS[i], p.chroma * CHROMA[i], p.hue))
  const at = step => scale[STEPS.indexOf(step)]
  const whiteOk = contrast(at(600), WHITE) >= 4.5 && !p.darkOnSolid
  const solid = whiteOk
    ? at(600)
    : at(400)
  const on = whiteOk
    ? WHITE
    : at(950)
  const ink = contrast(at(700), WHITE) >= 4.5
    ? at(700)
    : at(800)
  // `[data-palette]` (sans :root) permet aussi d'prévisualiser une palette dans un sélecteur.
  const isDefault = p.id === PALETTES[0].id
  const sel = `${isDefault ? ':where(:root),\n' : ''}[data-palette='${p.id}']`
  const darkSel = `${isDefault ? ':where(:root.dark),\n' : ''}:is(.dark [data-palette='${p.id}'], .dark[data-palette='${p.id}'])`
  css += `\n/* ${p.id} · bouton clair ${hex(solid)} */\n${sel} {\n`
  for (const [i, step] of STEPS.entries())
    css += `  --brand-${step}: ${triplet(scale[i])};\n`
  css += `  --brand-solid: ${triplet(solid)};\n  --brand-on: ${triplet(on)};\n  --brand-ink: ${triplet(ink)};\n}\n`
  css += `${darkSel} {\n  --brand-solid: ${triplet(at(400))};\n  --brand-on: ${triplet(at(950))};\n  --brand-ink: ${triplet(at(300))};\n}\n`
}
writeFileSync(new URL('../src/styles/palettes.css', import.meta.url), css)
