/**
 * Planche de tous les Shlagémons en 96 px, pour l'ouverture de la cinématique
 * de l'anomalie (170 vignettes d'un coup : une image au lieu de 170).
 *
 * À relancer après l'ajout d'un Shlagémon : node scripts/anomaly-atlas/index.mjs
 * Une vignette absente de la planche retombe sur l'image normale.
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const CELL = 96
const COLUMNS = 17
const ids = readdirSync('public/shlagemons')
  .filter(id => id !== 'prof-merdant' && existsSync(`public/shlagemons/${id}/${id}-w512.webp`))
  .sort()

const layers = await Promise.all(ids.map(async (id, i) => ({
  input: await sharp(`public/shlagemons/${id}/${id}-w512.webp`)
    .resize(CELL, CELL, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer(),
  left: (i % COLUMNS) * CELL,
  top: Math.floor(i / COLUMNS) * CELL,
})))
const rows = Math.ceil(ids.length / COLUMNS)

mkdirSync('public/anomaly', { recursive: true })
await sharp({
  create: {
    width: COLUMNS * CELL,
    height: rows * CELL,
    channels: 4,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  },
})
  .composite(layers)
  .webp({ quality: 78 })
  .toFile('public/anomaly/atlas.webp')
writeFileSync('src/data/anomalyAtlas.json', `${JSON.stringify({ columns: COLUMNS, rows, ids }, null, 2)}\n`)
console.log(`${ids.length} vignettes`)
