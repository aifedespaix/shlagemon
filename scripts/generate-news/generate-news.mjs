/**
 * Génère src/data/news.generated.json (Nouveautés de l'accueil) depuis `git log`.
 *
 * - Lit les commits conventionnels `feat:` et `fix:` (le reste est ignoré).
 * - Un trailer `News:` dans le corps du commit remplace le texte automatique
 *   (`News-text:`, `News-en:`, `News-text-en:` en option). `News: skip` masque le commit.
 * - Sans trailer, le sujet du commit est repris s'il ne contient pas de jargon technique.
 * - Fusionne avec le fichier déjà présent (clé = hash) : un clone peu profond (Cloudflare)
 *   ne perd donc jamais l'historique déjà généré. Ne fait jamais échouer le build.
 *
 * Usage : node scripts/generate-news/generate-news.mjs
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const outFile = resolve(root, 'src/data/news.generated.json')
/** Les nouveautés plus anciennes sont écrites à la main dans src/data/news.ts. */
const SINCE = '2026-12-09'
const MAX_ENTRIES = 80

const CODE_LIKE = /`|::|\(\)|:global|\.(?:vue|ts|js|css|json)\b|\p{Ll}\p{Lu}|\w_\w/u
const JARGON_WORDS = /\b(?:refactor|css|scoped|store|composable|ssr|ssg|vite|typecheck|lint|i18n|locales?|pinia|vue|props?|watcher|cache|bundle|perf|test|tests|mock|build|deps?|wrangler|ci|sw|pwa|api|dom|ref|computed|emit|tooltip|v-model)\b/i
const isJargon = s => CODE_LIKE.test(s) || JARGON_WORDS.test(s)

function git(args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
}

function readExisting() {
  if (!existsSync(outFile))
    return []
  try {
    const data = JSON.parse(readFileSync(outFile, 'utf8'))
    return Array.isArray(data)
      ? data
      : []
  }
  catch {
    return []
  }
}

function cap(s) {
  const t = s.trim().replace(/\s+/g, ' ')
  return t
    ? t[0].toUpperCase() + t.slice(1)
    : t
}

/** Coupe un sujet en liste sur les virgules hors parenthèses : 1er morceau = titre, reste = texte. */
function splitSubject(subject) {
  const parts = []
  let depth = 0
  let cur = ''
  for (const ch of subject) {
    if (ch === '(' || ch === '«')
      depth++
    if (ch === ')' || ch === '»')
      depth = Math.max(0, depth - 1)
    if (ch === ',' && depth === 0) {
      parts.push(cur)
      cur = ''
    }
    else {
      cur += ch
    }
  }
  parts.push(cur)
  const [first, ...rest] = parts.map(p => p.trim()).filter(Boolean)
  return {
    title: cap(first),
    text: rest.length
      ? `${cap(rest.join(', '))}.`
      : undefined,
  }
}

function parseCommit(raw) {
  const [hash, date, subject, body = ''] = raw.split('\x1F')
  const m = /^(feat|fix)(?:\([^)]*\))?!?:\s*(\S.*)$/i.exec(subject.trim())
  const trailers = {}
  for (const line of body.split('\n')) {
    const t = /^news(-text)?(-en)?:\s*(\S.*)$/i.exec(line.trim())
    if (t)
      trailers[`${t[1] ? 'text' : 'title'}${t[2] ? 'En' : 'Fr'}`] = t[3].trim()
  }
  if (trailers.titleFr?.toLowerCase() === 'skip')
    return null
  if (!trailers.titleFr && (!m || isJargon(m[2])))
    return null
  const kind = m && m[1].toLowerCase() === 'fix'
    ? 'fix'
    : 'feat'
  const auto = trailers.titleFr
    ? {
        title: cap(trailers.titleFr),
      }
    : splitSubject(m[2])
  const fr = { title: auto.title }
  const text = trailers.textFr ?? auto.text
  if (text)
    fr.text = text
  const entry = {
    hash: hash.slice(0, 8),
    date,
    kind,
    fr,
  }
  if (trailers.titleEn) {
    entry.en = {
      title: cap(trailers.titleEn),
      ...(trailers.textEn
        ? { text: trailers.textEn }
        : {}),
    }
  }
  return entry
}

function generate() {
  let log = ''
  try {
    log = git([
      'log',
      `--since=${SINCE}`,
      '--no-merges',
      '--max-count=600',
      '--format=%H%x1F%as%x1F%s%x1F%b%x1E',
    ])
  }
  catch (e) {
    console.warn(`[news] git indisponible, fichier commité conservé (${e.message.split('\n')[0]})`)
    return
  }
  const fresh = log.split('\x1E').map(s => s.trim()).filter(Boolean).map(parseCommit).filter(Boolean)
  const known = new Set(fresh.map(e => e.hash))
  const merged = [
    ...fresh,
    ...readExisting().filter(e => !known.has(e.hash)),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, MAX_ENTRIES)
  const json = `${JSON.stringify(merged, null, 2)}\n`
  if (!existsSync(outFile) || readFileSync(outFile, 'utf8') !== json)
    writeFileSync(outFile, json)
  console.log(`[news] ${merged.length} nouveautés (${fresh.length} lues dans git)`)
}

try {
  generate()
}
catch (e) {
  console.warn(`[news] échec ignoré : ${e.message}`)
}
