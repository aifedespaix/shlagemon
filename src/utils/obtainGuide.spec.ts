import { describe, expect, it } from 'vitest'
import { allShlagemons } from '~/data/shlagemons'
import { zonesData } from '~/data/zones'
import { LAB_UNLOCK_SPECIES } from './labObjective'
import { obtainWays, rootOf } from './obtainGuide'

const byId = (id: string) => allShlagemons.find(b => b.id === id)!
const ctx = {
  species: allShlagemons,
  zones: zonesData,
  owned: [],
  canAccess: () => true,
}

describe('obtain guide', () => {
  it('gives every non-legendary species at least one way', () => {
    const stuck = allShlagemons.filter(b => b.speciality !== 'legendary' && !obtainWays(b, ctx).length)
    expect(stuck).toEqual([])
    expect(LAB_UNLOCK_SPECIES).toBe(164)
  })

  it('leaves legendaries to the laboratory', () => {
    expect(obtainWays(byId('mewteub'), ctx)).toEqual([])
  })

  it('sends a starter to an egg, then to breeding once the line is owned', () => {
    expect(obtainWays(byId('salamiches'), ctx).map(w => w.kind)).toEqual(['egg'])
    const owned = [
      {
        base: byId('raptorincel'),
      },
    ] as never
    expect(obtainWays(byId('salamiches'), { ...ctx, owned }).map(w => w.kind)).toEqual(['breed', 'egg'])
  })

  it('proposes the evolution of an owned pre-form first', () => {
    const owned = [
      {
        base: byId('salamiches'),
      },
    ] as never
    expect(obtainWays(byId('raptorincel'), { ...ctx, owned })[0]).toMatchObject({ kind: 'evolve', level: 16 })
    expect(rootOf('raptorincel', allShlagemons)).toBe('salamiches')
  })
})
