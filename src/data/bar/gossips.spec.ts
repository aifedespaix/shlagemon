import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { gossipsAt } from '~/stores/bar'
import { barNames } from './bars'
import { barGossips } from './gossips'

type Tree = Record<string, unknown>

const translations = parse(readFileSync(resolve(__dirname, 'gossips.i18n.yml'), 'utf8')) as Record<'fr' | 'en', Tree>

function lookup(tree: Tree, key: string): unknown {
  return key
    .replace(/^data\.bar\.gossips\./, '')
    .split('.')
    .reduce<unknown>((node, part) => (node as Tree | undefined)?.[part], tree)
}

describe('bar gossips', () => {
  it('have unique ids', () => {
    const ids = barGossips.map(g => g.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it.each(['fr', 'en'] as const)('are all translated in %s', (locale) => {
    const missing = barGossips
      .flatMap(g => g.lines.map(l => l.text))
      .filter(key => typeof lookup(translations[locale], key) !== 'string')
    expect(missing).toEqual([])
  })

  it('give every bar at least two gossips of its own', () => {
    for (const village of Object.keys(barNames)) {
      const own = barGossips.filter(g => g.villages !== 'all' && !g.kingZone && g.villages.includes(village as never))
      expect(own.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('only tell a king gossip once the king is beaten', () => {
    const ids = (beaten: boolean) => gossipsAt(barGossips, 'village-boule', () => beaten).map(g => g.id)
    expect(ids(false)).not.toContain('lahaine-jukebox')
    expect(ids(true)).toContain('lahaine-jukebox')
    expect(ids(true)).toContain('boule-name')
    expect(ids(true)).not.toContain('paume-round')
  })
})
