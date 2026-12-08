import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { pcMails } from './mails'

type Tree = Record<string, unknown>

const translations = parse(readFileSync(resolve(__dirname, 'mails.i18n.yml'), 'utf8')) as Record<'fr' | 'en', Tree>

function lookup(tree: Tree, key: string): unknown {
  return key
    .replace(/^data\.pc\.mails\./, '')
    .split('.')
    .reduce<unknown>((node, part) => (node as Tree | undefined)?.[part], tree)
}

describe('pc mails', () => {
  it('have unique ids', () => {
    const ids = pcMails.map(m => m.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it.each(['fr', 'en'] as const)('have every text translated in %s', (locale) => {
    const keys = pcMails.flatMap(m => [
      m.subject,
      ...m.body,
      ...(m.fromName
        ? [m.fromName]
        : []),
      ...(m.attachment
        ? [m.attachment.label]
        : []),
    ])
    const missing = keys.filter(key => typeof lookup(translations[locale], key) !== 'string')
    expect(missing).toEqual([])
  })
})
