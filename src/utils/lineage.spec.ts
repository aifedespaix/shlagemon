import type { BaseShlagemon } from '~/type'
import { describe, expect, it } from 'vitest'
import { allShlagemons } from '~/data/shlagemons'
import { buildLineageIndex, getLineageStatus, knownSpeciesIds } from './lineage'

function mon(id: string, evolutions: BaseShlagemon[] = []): BaseShlagemon {
  return {
    id,
    name: id as any,
    description: id as any,
    types: [],
    speciality: 'evolution0',
    evolutions: evolutions.map(base => ({
      base,
      condition: { type: 'lvl', value: 10 },
    })),
  }
}

describe('lineage', () => {
  const c = mon('c')
  const b = mon('b', [c])
  const a = mon('a', [b])
  const e1 = mon('e1')
  const e2 = mon('e2')
  const eevee = mon('eevee', [e1, e2])
  const solo = mon('solo')
  const index = buildLineageIndex([c, b, a, e1, e2, eevee, solo])

  it('relie pré-évolutions et évolutions, racine d\'abord', () => {
    expect(index.get('b')!.map(m => m.id)).toEqual(['a', 'b', 'c'])
    expect(index.get('c')).toBe(index.get('a'))
  })

  it('gère les branches multiples', () => {
    expect(index.get('e2')!.map(m => m.id)).toEqual(['eevee', 'e1', 'e2'])
  })

  it('une espèce seule est sa propre lignée, complète et marquée single', () => {
    const s = getLineageStatus('solo', new Set(), index)
    expect(s.single).toBe(true)
    expect(s.complete).toBe(false)
  })

  it('dit si une évolution ou une pré-évolution manque', () => {
    const status = (id: string, owned: string[]) => getLineageStatus(id, new Set(owned), index)
    // Milieu de chaîne : il manque le prédécesseur et le successeur.
    expect(status('b', ['b'])).toMatchObject({ missingBefore: true, missingAfter: true })
    // Début de chaîne : seul le successeur manque.
    expect(status('a', ['a', 'b'])).toMatchObject({ missingBefore: false, missingAfter: true })
    // Fin de chaîne : seul le prédécesseur manque.
    expect(status('c', ['c', 'b'])).toMatchObject({ missingBefore: true, missingAfter: false })
    // Branche sœur manquante : ni l'un ni l'autre, le nombre seul suffit.
    expect(status('e1', ['eevee', 'e1'])).toMatchObject({ missingBefore: false, missingAfter: false })
    // Lignée complète.
    expect(status('b', ['a', 'b', 'c'])).toMatchObject({ missingBefore: false, missingAfter: false })
  })

  it('compte les formes possédées et manquantes', () => {
    const s = getLineageStatus('a', new Set(['a', 'c']), index)
    expect(s.owned.map(m => m.id)).toEqual(['a', 'c'])
    expect(s.missing.map(m => m.id)).toEqual(['b'])
    expect(s.complete).toBe(false)
    expect(getLineageStatus('c', new Set(['a', 'b', 'c']), index).complete).toBe(true)
  })

  it('branches : il faut toutes les formes', () => {
    expect(getLineageStatus('eevee', new Set(['eevee', 'e1']), index).missing.map(m => m.id)).toEqual(['e2'])
  })

  it('découvertes : possédées, battues, pré-évolutions des possédées', () => {
    const all = [c, b, a, e1, e2, eevee, solo]
    const known = knownSpeciesIds(all, new Set(['c']), ['e1'])
    expect([...known].sort()).toEqual(['a', 'b', 'c', 'e1'])
    expect(knownSpeciesIds(all, new Set(['a'])).has('b')).toBe(false)
  })

  it('les données réelles : chaque espèce appartient à une lignée qui la contient', () => {
    const real = buildLineageIndex(allShlagemons)
    for (const m of allShlagemons)
      expect(real.get(m.id)!.some(x => x.id === m.id)).toBe(true)
  })
})
