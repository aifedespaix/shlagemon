#!/usr/bin/env node
/**
 * Construit le site pour l'APK Android, allège `dist/` puis le copie dans le projet natif.
 * `dist/` n'est alors plus déployable sur le web : relancer `pnpm build` pour ça.
 */
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import process from 'node:process'

function run(cmd) {
  return execSync(cmd, {
    stdio: 'inherit',
    env: { ...process.env, NATIVE_APP: '1' },
  })
}
const dist = 'dist'

run('pnpm build')

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory()
      ? walk(path)
      : [path]
  })
}

/** Originaux PNG doublés d'un WebP : le jeu n'affiche que ce dernier. */
const originals = ['shlagemons', 'characters']
  .flatMap(dir => walk(join(dist, dir)))
  .filter(path => path.endsWith('.png') && existsSync(path.replace(/\.png$/, '.webp')))
/** Fichiers qui ne servent qu'au référencement et à l'installation depuis le web. */
const webOnly = [
  'screenshots',
  'thumbnail.jpg',
  'logo.svg',
  'logo.png',
  'favicon.svg',
  'favicon-dark.svg',
  'safari-pinned-tab.svg',
]
  .map(name => join(dist, name))
for (const path of [
  ...originals,
  ...webOnly,
])
  rmSync(path, { recursive: true, force: true })

// Les sons importés par le code sont copiés une seconde fois dans `assets/` : on ne garde que `audio/`.
const hash = path => createHash('sha1').update(readFileSync(path)).digest('hex')
const audioUrls = new Map(walk(join(dist, 'audio')).map(path => [
  hash(path),
  `/${relative(dist, path)}`,
]))
const duplicates = walk(join(dist, 'assets'))
  .filter(path => path.endsWith('.ogg'))
  .map(path => ({
    path,
    url: audioUrls.get(hash(path)),
  }))
  .filter(entry => entry.url)
for (const file of walk(dist).filter(p => /\.(?:js|html|css)$/.test(p))) {
  const before = readFileSync(file, 'utf8')
  let after = before
  for (const { path, url } of duplicates)
    after = after.replaceAll(`/${relative(dist, path)}`, url)
  if (after !== before)
    writeFileSync(file, after)
}
for (const { path } of duplicates)
  rmSync(path)

const bytes = walk(dist).reduce((sum, path) => sum + statSync(path).size, 0)
console.log(`APK : ${originals.length} PNG et ${duplicates.length} sons en double retirés, ${Math.round(bytes / 1024 / 1024)} Mo embarqués`)

run('pnpm exec cap sync android')
