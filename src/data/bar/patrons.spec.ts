import type { BarContext, BarConversation } from '~/type/bar'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { resolveTalk, seatPatrons } from '~/stores/bar'
import { BALL_TIER_1_MAX_LEVEL, BALL_TIER_2_MAX_LEVEL } from '~/utils/capture'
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
        ...ch.reply.map(r => r.text),
      ]),
    ]),
  ]
}

function seat(ctx: BarContext, heard: Record<string, boolean>, id: string) {
  return seatPatrons(barPatrons, ctx, heard).find(s => s.patron.id === id)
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

describe('seatPatrons', () => {
  it('only seats a king once beaten, in their village', () => {
    const ids = (ctx: BarContext) => seatPatrons(barPatrons, ctx, {}).map(s => s.patron.id)
    expect(ids(context())).not.toContain('king-ravin-fesse-molle')
    expect(ids(context({
      isKingDefeated: id => id === 'ravin-fesse-molle',
    }))).toContain('king-ravin-fesse-molle')
    expect(ids(context({
      villageId: 'village-paume',
      isKingDefeated: id => id === 'ravin-fesse-molle',
    }))).not.toContain('king-ravin-fesse-molle')
  })

  it('only seats François Filou from level 20', () => {
    expect(seat(context({ highestLevel: 19 }), {}, 'francois-filou')).toBeUndefined()
    expect(seat(context({ highestLevel: 20 }), {}, 'francois-filou')).toBeDefined()
  })

  it('puts patrons with a useful tip first and fully heard ones last', () => {
    const seats = seatPatrons(barPatrons, context({ pendingKing: true }), { 'patrick-balkanaille-welcome': true })
    expect(seats[0].patron.id).toBe('eric-zemmerde')
    expect(seats[0].relevant).toBe(true)
    expect(seats.at(-1)?.patron.id).toBe('patrick-balkanaille')
    expect(seats.at(-1)?.unheard).toBe(false)
  })

  it('moves on to the next talk once one is heard', () => {
    const first = seat(context(), {}, 'gerard-despoivrieu')!
    expect(first.conversation.id).toBe('gerard-despoivrieu-intro')
    expect(first.heardCount).toBe(0)
    const next = seat(context(), { 'gerard-despoivrieu-intro': true }, 'gerard-despoivrieu')!
    expect(next.conversation.id).toBe('gerard-despoivrieu-balls')
    expect(next.heardCount).toBe(1)
    expect(next.unlockedCount).toBe(2)
  })

  it('unlocks the second talk of a king second talk fifteen levels after their zone', () => {
    const ctx = (highestLevel: number) => context({
      highestLevel,
      isKingDefeated: id => id === 'ravin-fesse-molle',
    })
    const heard = { 'king-ravin-fesse-molle': true }
    expect(seat(ctx(20), heard, 'king-ravin-fesse-molle')?.unheard).toBe(false)
    expect(seat(ctx(200), heard, 'king-ravin-fesse-molle')?.conversation.id).toBe('king-ravin-fesse-molle-later')
  })

  it('flags the Multi-EXP talk as new again once the Multi-EXP is unlocked', () => {
    const heard = { 'francois-filou-intro': true, 'francois-filou-multiexp-locked': true }
    const before = seat(context({ highestLevel: 30 }), heard, 'francois-filou')
    const after = seat(context({ highestLevel: 30, multiExpUnlocked: true }), heard, 'francois-filou')
    expect(before?.unheard).toBe(false)
    expect(after?.unheard).toBe(true)
    expect(after?.conversation.id).toBe('francois-filou-multiexp-unlocked')
  })
})
