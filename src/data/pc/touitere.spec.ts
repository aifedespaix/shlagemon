import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { kings } from '~/data/kings'
import { PC_ARTICLE_IDS } from '~/type/pc'
import { pcPosts, pcTrends } from './touitere'

type Tree = Record<string, unknown>
const translations = parse(readFileSync(resolve(__dirname, 'touitere.i18n.yml'), 'utf8')) as Record<'fr' | 'en', Tree>

function lookup(tree: Tree, key: string): unknown {
  return key.replace(/^data\.pc\.touitere\./, '').split('.').reduce<unknown>((node, part) => (node as Tree | undefined)?.[part], tree)
}

describe('x network', () => {
  it('has unique post and trend ids', () => {
    expect(new Set(pcPosts.map(p => p.id)).size).toBe(pcPosts.length)
    expect(new Set(pcTrends.map(t => t.id)).size).toBe(pcTrends.length)
  })

  it.each(['fr', 'en'] as const)('has every text translated in %s', (locale) => {
    const keys = [
      ...pcPosts.map(p => p.text),
      ...pcTrends.map(t => t.hint),
    ]
    expect(keys.filter(key => typeof lookup(translations[locale], key) !== 'string')).toEqual([])
  })

  it('lets each king post about the zone they rule', () => {
    for (const post of pcPosts.filter(p => p.id.startsWith('king-'))) {
      const zone = post.id.replace(/^king-/, '') as keyof typeof kings
      expect(kings[zone]?.character.id).toBe(post.author.id)
    }
  })

  it('opens existing articles and always shows some trends', () => {
    for (const trend of pcTrends)
      expect(PC_ARTICLE_IDS).toContain(trend.article)
    expect(pcTrends.filter(t => t.isActive({} as never)).length).toBeGreaterThan(0)
  })
})
