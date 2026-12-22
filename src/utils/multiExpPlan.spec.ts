import type { PlanMon } from './multiExpPlan'
import type { BaseShlagemon } from '~/type'
import { describe, expect, it } from 'vitest'
import { nextLevelEvolution, pickCoach, planTeam } from './multiExpPlan'

function mon(id: string, lvl: number, extra: Partial<PlanMon> = {}): PlanMon {
  return {
    id,
    lvl,
    canLead: true,
    canGain: true,
    newEvolutionIn: null,
    ...extra,
  }
}

const mons = [
  mon('main', 96),
  mon('a', 12),
  mon('b', 31),
  mon('c', 44),
  mon('d', 90, { newEvolutionIn: 4 }),
  mon('e', 70, { newEvolutionIn: 2 }),
]
const base = {
  mons,
  principalId: 'main',
  slots: 3,
  gap: 30,
}

describe('multiExpPlan', () => {
  it('keeps the principal and only takes those who can gain with it', () => {
    expect(planTeam('low', { ...base, keepPrincipal: true })).toEqual({
      principalId: 'main',
      teamIds: ['e', 'd'],
    })
  })

  it('changes the principal so that the lowest ones gain XP', () => {
    expect(planTeam('low', { ...base, keepPrincipal: false })).toEqual({
      principalId: 'b',
      teamIds: ['a', 'c', 'e'],
    })
  })

  it('only takes new evolutions, the closest first', () => {
    const plan = planTeam('evo', { ...base, gap: 60, keepPrincipal: true })
    expect(plan.teamIds).toEqual(['e', 'd'])
  })

  it('fills every slot with anyone who can still gain, lowest first', () => {
    const plan = planTeam('low', { ...base, slots: 9, keepPrincipal: false })
    expect(plan.teamIds).toEqual(['a', 'c', 'e', 'd', 'main'])
  })

  it('looks further up when no coach can reach the lowest', () => {
    const lonely = [
      mon('main', 96),
      mon('a', 1),
      mon('b', 40),
      mon('c', 55),
    ]
    expect(planTeam('low', { ...base, mons: lonely, keepPrincipal: false })).toEqual({
      principalId: 'c',
      teamIds: ['b', 'main'],
    })
  })

  it('never picks a busy or exhausted coach', () => {
    expect(pickCoach([
      mon('x', 40, { canLead: false }),
      mon('y', 35),
    ], 12, 30, 'a')?.id).toBe('y')
  })

  it('finishes the highest first', () => {
    expect(planTeam('high', { ...base, keepPrincipal: true }).teamIds).toEqual(['d', 'e'])
  })

  it('lowers the principal when slots would stay empty', () => {
    const spread = [
      mon('main', 96),
      mon('a', 90),
      mon('b', 50),
      mon('c', 70),
    ]
    expect(planTeam('high', { ...base, mons: spread, keepPrincipal: false })).toEqual({
      principalId: 'c',
      teamIds: ['main', 'a', 'b'],
    })
  })

  it('avoids a principal that would merge into an owned species', () => {
    const chain = [
      mon('main', 96),
      mon('a', 20, { newEvolutionIn: 5 }),
      mon('b', 45, { wouldMerge: true }),
      mon('c', 40),
    ]
    expect(planTeam('evo', { ...base, mons: chain, keepPrincipal: false }).principalId).toBe('c')
  })

  it('finishes a chain from the top: 2 before 1, then 1 once 2 is gone', () => {
    const three = { id: 'three' }
    const two = {
      id: 'two',
      evolution: {
        base: three,
        condition: { type: 'lvl', value: 40 },
      },
    }
    const one = {
      id: 'one',
      evolution: {
        base: two,
        condition: { type: 'lvl', value: 20 },
      },
    }
    const of = (base: unknown, ownedIds: string[], allowEvolution = true) =>
      nextLevelEvolution({ lvl: 10, base: base as BaseShlagemon, allowEvolution }, new Set(ownedIds))

    expect(of(two, ['one', 'two'])).toEqual({ remaining: 30, isNew: true })
    expect(of(one, ['one', 'two'])?.isNew).toBe(false)
    expect(of(one, ['one', 'three'])?.isNew).toBe(true)
    expect(of(one, ['one'], false)).toBeNull()
  })
})
