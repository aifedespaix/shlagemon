import type { BarContext } from '~/type/bar'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { seatPatrons } from '~/stores/bar'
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

/** Every text key a patron can show, for every conversation variant. */
function allKeys(): string[] {
  const variants = [
    context(),
    context({ multiExpUnlocked: true }),
  ]
  return barPatrons.flatMap((patron) => {
    const conversations = variants.map(ctx => typeof patron.conversation === 'function'
      ? patron.conversation(ctx)
      : patron.conversation)
    return [
      patron.teaser,
      ...conversations.flatMap(c => [
        ...c.lines.map(l => l.text),
        ...(c.choices ?? []).flatMap(ch => [
          ch.label,
          ...ch.reply.map(r => r.text),
        ]),
      ]),
    ]
  })
}

describe('bar patrons', () => {
  it('have unique ids', () => {
    const ids = barPatrons.map(p => p.id)
    expect(new Set(ids).size).toBe(ids.length)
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
    const raymond = barPatrons.find(p => p.id === 'raymond')!
    const conversation = typeof raymond.conversation === 'function'
      ? raymond.conversation(context())
      : raymond.conversation
    expect(conversation.lines[2].params).toEqual({
      shlageballMax: BALL_TIER_1_MAX_LEVEL,
      superMax: BALL_TIER_2_MAX_LEVEL,
    })
    expect(lookup(translations.fr, conversation.lines[2].text)).toContain('{shlageballMax}')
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

  it('puts unheard tips first and heard talks last', () => {
    const seats = seatPatrons(barPatrons, context({ pendingKing: true }), { josiane: true })
    expect(seats[0].patron.id).toBe('gege')
    expect(seats[0].relevant).toBe(true)
    expect(seats.at(-1)?.patron.id).toBe('josiane')
    expect(seats.at(-1)?.unheard).toBe(false)
  })

  it('flags the Multi-EXP talk as new again once the Multi-EXP is unlocked', () => {
    const heard = { 'jean-mi-locked': true }
    const before = seatPatrons(barPatrons, context(), heard).find(s => s.patron.id === 'jean-mi')
    const after = seatPatrons(barPatrons, context({ multiExpUnlocked: true }), heard).find(s => s.patron.id === 'jean-mi')
    expect(before?.unheard).toBe(false)
    expect(after?.unheard).toBe(true)
  })
})
