import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import YAML from 'yaml'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const srcDir = join(root, 'src')

function walk(dir: string, out: string[] = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory())
      walk(full, out)
    else if (entry.name.endsWith('.i18n.yml'))
      out.push(full)
  }
  return out
}

function leaves(obj: any, prefix: string[] = []): [string, string][] {
  if (obj && typeof obj === 'object')
    return Object.entries(obj).flatMap(([k, v]) => leaves(v, [...prefix, k]))
  return [
    [
      prefix.join('.'),
      String(obj),
    ],
  ]
}

// locales/*.yml est généré par `pnpm i18n` : un oubli affiche les clés brutes.
describe('locales générées', () => {
  const locales: Record<string, any> = {
    fr: YAML.parse(readFileSync(join(root, 'locales/fr.yml'), 'utf8')),
    en: YAML.parse(readFileSync(join(root, 'locales/en.yml'), 'utf8')),
  }
  const files = walk(srcDir)

  it.each(files.map(f => relative(srcDir, f)))('%s est présent dans locales (lancer `pnpm i18n`)', (rel) => {
    const content = YAML.parse(readFileSync(join(srcDir, rel), 'utf8'))
    const ns = rel.replace(/\.i18n\.yml$/, '').split(sep).join('.')
    for (const lang of ['fr', 'en']) {
      for (const [key, value] of leaves(content?.[lang])) {
        const found = `${ns}.${key}`.split('.').reduce<any>((o, p) => o?.[p], locales[lang])
        expect(found, `${lang}: ${ns}.${key}`).toBe(value)
      }
    }
  })
})
