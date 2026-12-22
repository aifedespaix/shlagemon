import type { PlanMon } from './multiExpPlan'
import { describe, expect, it } from 'vitest'
import { pickCoach, planTeam } from './multiExpPlan'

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

  it('takes the closest new evolutions first', () => {
    expect(planTeam('evo', { ...base, keepPrincipal: true }).teamIds).toEqual(['e', 'd'])
  })

  it('never picks a busy or exhausted coach', () => {
    expect(pickCoach([
      mon('x', 40, { canLead: false }),
      mon('y', 35),
    ], 12, 30, 'a')?.id).toBe('y')
  })
})
