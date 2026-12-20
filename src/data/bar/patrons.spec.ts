import type { BarContext, BarConversation } from '~/type/bar'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { BALL_TIER_1_MAX_LEVEL, BALL_TIER_2_MAX_LEVEL } from '~/utils/capture'
import { pendingConversation, resolveTalk, talksToDeliver } from '~/utils/pcChat'
import { barNames } from './bars'
import { barPatrons, barVillageOfKing } from './patrons'

type Tree = Record<string, unknown>

const translations = parse(readFileSync(resolve(__dirname, 'patrons.i18n.yml'), 'utf8')) as Record<'fr' | 'en', Tree>

function lookup(tree: Tree, key: string): unknown {
  return key
    .replace(/^data\.bar\.patrons\./, '')
    .split('.')
    .reduce<unknown>((node, part) => (node as Tree | undefined)?.[part], tree)
}

function context(overrides: Partial<BarContext> = {}): BarContext {
  return {
    villageId: 'village-boule',
    highestLevel: 20,
    highestWildLevel: 20,
    hasBadge: () => false,
    isKingDefeated: () => false,
    arenaAvailableHere: false,
    pendingKing: false,
    multiExpUnlocked: false,
    reachableDexPercent: 100,
    clitolandUnlocked: false,
    ...overrides,
  }
}

/** Contexts that together reach every talk and every talk variant. */
const everyContext = [
  context(),
  context({
    highestLevel: 200,
    highestWildLevel: 200,
    multiExpUnlocked: true,
    hasBadge: () => true,
    isKingDefeated: () => true,
  }),
]

/** Every conversation a patron can have, in every context. */
function allConversations(): BarConversation[] {
  return barPatrons.flatMap(patron => patron.talks.flatMap(talk => everyContext.map(ctx => resolveTalk(talk, ctx))))
}

/** Every text key a patron can show. */
function allKeys(): string[] {
  return [
    ...barPatrons.map(p => p.teaser),
    ...allConversations().flatMap(c => [
      ...c.lines.map(l => l.text),
      ...(c.choices ?? []).flatMap(ch => [
        ch.label,
        ...(ch.say
          ? [ch.say]
          : []),
        ...ch.reply.map(r => r.text),
      ]),
    ]),
  ]
}

function patron(id: string) {
  return barPatrons.find(p => p.id === id)!
}

/** Stamps every id as delivered at the same time. */
function stamp(ids: readonly string[]): Record<string, number> {
  return Object.fromEntries(ids.map(id => [id, 1]))
}

describe('bar patrons', () => {
  it('have unique ids and unique conversation ids', () => {
    const ids = barPatrons.map(p => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    const byPatron = barPatrons.flatMap(patron => [
      ...new Set(patron.talks.flatMap(talk => everyContext.map(ctx => resolveTalk(talk, ctx).id))),
    ])
    expect(new Set(byPatron).size).toBe(byPatron.length)
  })

  it.each(['fr', 'en'] as const)('have every text translated in %s', (locale) => {
    const missing = allKeys().filter(key => typeof lookup(translations[locale], key) !== 'string')
    expect(missing).toEqual([])
  })

  it('send every defeated king to a village that has a bar', () => {
    for (const patron of barPatrons.filter(p => p.id.startsWith('king-'))) {
      expect(patron.villages).not.toBe('all')
      expect(patron.villages).toHaveLength(1)
      expect(Object.keys(barNames)).toContain((patron.villages as string[])[0])
    }
  })

  it('quote the real ball level caps', () => {
    const balls = allConversations().find(c => c.id === 'gerard-despoivrieu-balls')!
    const quoting = balls.lines.filter(l => String(lookup(translations.fr, l.text)).includes('{shlageballMax}'))
    expect(quoting.length).toBeGreaterThan(0)
    for (const line of quoting) {
      expect(line.params).toEqual({
        shlageballMax: BALL_TIER_1_MAX_LEVEL,
        superMax: BALL_TIER_2_MAX_LEVEL,
      })
    }
  })

  it('send a king to the first village after their zone', () => {
    expect(barVillageOfKing('ravin-fesse-molle')).toBe('village-boule')
    expect(barVillageOfKing('precipice-nanard')).toBe('village-paume')
    expect(barVillageOfKing('trou-du-bide')).toBe('village-clitoland')
    expect(barVillageOfKing('mont-kouillasse')).toBe('village-giga-schlag')
  })
})

describe('patron chats', () => {
  it('only lets a king write once beaten', () => {
    const king = patron('king-ravin-fesse-molle')
    expect(talksToDeliver(king, context(), {}, {})).toEqual([])
    expect(talksToDeliver(king, context({
      isKingDefeated: id => id === 'ravin-fesse-molle',
    }), {}, {}))
      .toEqual(['king-ravin-fesse-molle'])
  })

  it('only lets François Filou write from level 20', () => {
    expect(talksToDeliver(patron('francois-filou'), context({ highestLevel: 19 }), {}, {})).toEqual([])
    expect(talksToDeliver(patron('francois-filou'), context({ highestLevel: 20 }), {}, {})).toEqual(['francois-filou-intro'])
  })

  it('sends the next talk only once the previous one is read', () => {
    const gerard = patron('gerard-despoivrieu')
    const first = talksToDeliver(gerard, context(), {}, {})
    expect(first).toEqual(['gerard-despoivrieu-intro'])
    const delivered = stamp(first)
    expect(talksToDeliver(gerard, context(), delivered, {})).toEqual([])
    expect(pendingConversation(gerard, delivered, {})).toBe('gerard-despoivrieu-intro')
    const heard = { 'gerard-despoivrieu-intro': true }
    expect(talksToDeliver(gerard, context(), delivered, heard)).toEqual(['gerard-despoivrieu-balls'])
    expect(pendingConversation(gerard, delivered, heard)).toBeUndefined()
  })

  it('delivers at once the talks an older save already heard', () => {
    const gerard = patron('gerard-despoivrieu')
    const heard = { 'gerard-despoivrieu-intro': true }
    expect(talksToDeliver(gerard, context(), {}, heard)).toEqual(['gerard-despoivrieu-intro', 'gerard-despoivrieu-balls'])
  })

  it('sends the second talk of a king fifteen levels after their zone', () => {
    const king = patron('king-ravin-fesse-molle')
    const ctx = (highestLevel: number) => context({
      highestLevel,
      isKingDefeated: id => id === 'ravin-fesse-molle',
    })
    const delivered = stamp(['king-ravin-fesse-molle'])
    const heard = { 'king-ravin-fesse-molle': true }
    expect(talksToDeliver(king, ctx(20), delivered, heard)).toEqual([])
    expect(talksToDeliver(king, ctx(200), delivered, heard)).toEqual(['king-ravin-fesse-molle-later'])
  })

  it('writes again about the Multi-EXP once it is unlocked', () => {
    const filou = patron('francois-filou')
    const delivered = stamp(['francois-filou-intro', 'francois-filou-multiexp-locked'])
    const heard = { 'francois-filou-intro': true, 'francois-filou-multiexp-locked': true }
    expect(talksToDeliver(filou, context({ highestLevel: 30 }), delivered, heard)).toEqual([])
    expect(talksToDeliver(filou, context({ highestLevel: 30, multiExpUnlocked: true }), delivered, heard))
      .toEqual(['francois-filou-multiexp-unlocked'])
  })
})

describe('player replies', () => {
  it('send a sentence of their own, different from the button intent', () => {
    for (const choice of allConversations().flatMap(c => c.choices ?? [])) {
      expect(choice.say, choice.label).toBeTruthy()
      for (const locale of ['fr', 'en'] as const)
        expect(lookup(translations[locale], choice.say!), `${locale} ${choice.say}`).not.toBe(lookup(translations[locale], choice.label))
    }
  })
})
