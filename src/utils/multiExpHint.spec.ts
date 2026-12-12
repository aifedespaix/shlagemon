import type { BaseShlagemon } from '~/type'
import { describe, expect, it } from 'vitest'
import { buildLineageIndex, getLineageStatus } from './lineage'
import { getMultiExpHint, multiExpHintRank } from './multiExpHint'

function base(id: string, evolutions: { to: BaseShlagemon, lvl?: number }[] = []): BaseShlagemon {
  return {
    id,
    name: id as any,
    description: id as any,
    types: [],
    speciality: 'evolution0',
    evolutions: evolutions.map(({ to, lvl }) => ({
      base: to,
      condition: lvl
        ? { type: 'lvl', value: lvl }
        : {
            type: 'item',
            value: { id: 'stone' } as any,
          },
    })),
  }
}

const c = base('c')
const b = base('b', [
  { to: c, lvl: 40 },
])
const a = base('a', [
  { to: b, lvl: 20 },
])
const solo = base('solo')
const stoned = base('stoned', [
  {
    to: base('x'),
  },
])
const index = buildLineageIndex([a, b, c, solo, stoned])

function hint(mon: BaseShlagemon, lvl: number, owned: string[], allowEvolution?: boolean) {
  const set = new Set(owned)
  return getMultiExpHint({ base: mon, lvl, allowEvolution }, set, getLineageStatus(mon.id, set, index))
}

describe('getMultiExpHint', () => {
  it('compte les formes manquantes et la nouvelle évolution', () => {
    const h = hint(a, 12, ['a'])
    expect(h.missing).toBe(2)
    expect(h.complete).toBe(false)
    expect(h.evolution).toMatchObject({
      state: 'new',
      kind: 'lvl',
      target: 20,
      remaining: 8,
      ready: false,
    })
  })

  it('distingue l\'évolution déjà possédée', () => {
    const h = hint(a, 12, ['a', 'b'])
    expect(h.missing).toBe(1)
    expect(h.evolution?.state).toBe('owned')
  })

  it('marque la lignée complète', () => {
    const h = hint(c, 50, ['a', 'b', 'c'])
    expect(h.complete).toBe(true)
    expect(h.evolution).toBeNull()
  })

  it('signale un Shlagémon prêt à évoluer ou bloqué', () => {
    expect(hint(a, 25, ['a']).evolution).toMatchObject({ ready: true, remaining: 0 })
    expect(hint(a, 25, ['a'], false).evolution?.blocked).toBe(true)
  })

  it('traite l\'évolution par objet', () => {
    const h = hint(stoned, 30, ['stoned'])
    expect(h.evolution).toMatchObject({ kind: 'item', target: null, state: 'new' })
  })

  it('une espèce seule n\'a ni lignée à compléter ni évolution', () => {
    const h = hint(solo, 5, ['solo'])
    expect(h).toMatchObject({
      single: true,
      complete: false,
      missing: 0,
      evolution: null,
    })
  })

  it('classe les évolutions proches et nouvelles en premier', () => {
    const near = hint(a, 19, ['a'])
    const far = hint(a, 5, ['a'])
    const dup = hint(a, 19, ['a', 'b'])
    const item = hint(stoned, 30, ['stoned'])
    const none = hint(solo, 1, ['solo'])
    const ranks = [near, far, item, dup, none].map(multiExpHintRank)
    expect(ranks).toEqual([...ranks].sort((x, y) => x - y))
  })
})
