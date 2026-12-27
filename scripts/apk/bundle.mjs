/**
 * Contenu du jeu tel que l'appli Android l'utilise, calculé à partir d'un build web (`dist/`).
 * Sert à la fois à fabriquer l'APK et à publier la liste des fichiers que l'appli compare aux siens
 * pour se mettre à jour : les deux doivent rester identiques.
 */
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/**
 * Plus petit numéro d'APK capable de faire tourner le code web actuel. À relever quand le jeu se met
 * à dépendre d'un nouveau module ou plugin Android : l'appli demande alors la nouvelle APK.
 */
export const MIN_APK = 0

/** Adresse publique du site, d'où l'appli télécharge les fichiers changés. */
export const OTA_ORIGIN = 'https://shlagemon.aifedespaix.com'

/** Fichiers qui ne servent qu'au site : référencement, installation PWA, Cloudflare. */
const WEB_ONLY = /^(?:screenshots\/|\.vite\/|ota\/|_headers$|thumbnail\.jpg$|logo\.(?:svg|png)$|favicon(?:-dark)?\.svg$|safari-pinned-tab\.svg$|sw\.js$|workbox-[\w-]+\.js$)/
/** Le serveur local de l'appli ne lit que `index.html`. */
const OTHER_PAGE = /^(?!index\.html$).*\.html$/
/** Fichiers texte : servis à part, sans extension, pour que Cloudflare ne les retouche pas. */
const TEXT = /\.(?:js|css|html|json|webmanifest|txt|xml|svg)$/

const hashOf = content => createHash('sha256').update(content).digest('hex')

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory()
      ? walk(path)
      : [path]
  })
}

/**
 * `Map` chemin → `{ sha256, content? }` ; `content` est présent si le fichier diffère de celui de
 * `dist/`. `removed` liste les fichiers de `dist/` que l'appli n'embarque pas.
 */
export function appBundle(dist) {
  const all = walk(dist).map(path => relative(dist, path).split(sep).join('/'))
  const read = path => readFileSync(join(dist, path))
  const hashes = new Map(all.map(path => [
    path,
    hashOf(read(path)),
  ]))

  // Les originaux PNG doublés d'un WebP ne sont jamais affichés.
  const original = path => /^(?:shlagemons|characters)\/.*\.png$/.test(path) && existsSync(join(dist, path.replace(/\.png$/, '.webp')))
  // Les sons importés par le code sont copiés une seconde fois dans `assets/` : on ne garde que `audio/`.
  const audio = new Map(all.filter(p => p.startsWith('audio/')).map(p => [
    hashes.get(p),
    p,
  ]))
  const duplicates = new Map(all
    .filter(p => p.startsWith('assets/') && p.endsWith('.ogg') && audio.has(hashes.get(p)))
    .map(p => [
      p,
      audio.get(hashes.get(p)),
    ]))

  const files = new Map()
  const removed = []
  for (const path of all) {
    if (WEB_ONLY.test(path) || OTHER_PAGE.test(path) || original(path) || duplicates.has(path)) {
      removed.push(path)
      continue
    }
    const entry = {
      sha256: hashes.get(path),
    }
    if (duplicates.size && /\.(?:js|html|css)$/.test(path)) {
      const before = read(path).toString('utf8')
      let after = before
      for (const [copy, kept] of duplicates)
        after = after.replaceAll(`/${copy}`, `/${kept}`)
      if (after !== before) {
        entry.content = Buffer.from(after)
        entry.sha256 = hashOf(entry.content)
      }
    }
    files.set(path, entry)
  }
  return { files, removed }
}

/** Ajoute `dist/ota/` au build web : la liste des fichiers et ceux qu'il faut servir à part. */
export function writeOtaManifest(dist, build) {
  rmSync(join(dist, 'ota'), { recursive: true, force: true })
  const { files } = appBundle(dist)
  mkdirSync(join(dist, 'ota/files'), { recursive: true })
  const list = [...files].map(([path, { sha256, content }]) => {
    if (!TEXT.test(path) && !content)
      return [path, sha256, `${OTA_ORIGIN}/${path.split('/').map(encodeURIComponent).join('/')}`]
    writeFileSync(join(dist, 'ota/files', sha256), content ?? readFileSync(join(dist, path)))
    return [path, sha256, `${OTA_ORIGIN}/ota/files/${sha256}`]
  })
  const version = { build, minApk: MIN_APK }
  writeFileSync(join(dist, 'ota/manifest.json'), JSON.stringify({ ...version, files: list }))
  writeFileSync(join(dist, 'ota/version.json'), JSON.stringify(version))
}
