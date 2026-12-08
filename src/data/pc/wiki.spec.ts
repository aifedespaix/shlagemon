import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { PC_ARTICLE_IDS } from '~/type/pc'
import { pcArticles } from './wiki'

type Tree = Record<string, unknown>
const translations = parse(readFileSync(resolve(__dirname, 'wiki.i18n.yml'), 'utf8')) as Record<'fr' | 'en', Tree>

function lookup(tree: Tree, key: string): unknown {
  return key.replace(/^data\.pc\.wiki\./, '').split('.').reduce<unknown>((node, part) => (node as Tree | undefined)?.[part], tree)
}

describe('shlagipédia', () => {
  it('has one article per id', () => {
    expect(pcArticles.map(a => a.id).sort()).toEqual([...PC_ARTICLE_IDS].sort())
  })

  it.each(['fr', 'en'] as const)('has every text translated in %s, with its values', (locale) => {
    for (const article of pcArticles) {
      for (const key of [article.title, article.banner, ...article.paragraphs]) {
        const text = lookup(translations[locale], key)
        expect(typeof text, key).toBe('string')
        for (const [, name] of String(text).matchAll(/\{(\w+)\}/g))
          expect(article.params, `${key} {${name}}`).toHaveProperty(name)
      }
    }
  })
})
