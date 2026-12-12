import { describe, expect, it } from 'vitest'
import { teamMalusPercent, teamReferenceLevel } from './teamMalus'

describe('teamMalus', () => {
  it('uses the best five others', () => {
    expect(teamReferenceLevel([50, 40, 30, 20, 10, 1, 1])).toBe(30)
    expect(teamReferenceLevel([])).toBe(0)
  })

  it('does not punish a lone Shlagémon or a balanced team', () => {
    expect(teamMalusPercent(60, [])).toBe(0)
    expect(teamMalusPercent(60, [55, 52, 50])).toBe(0)
    expect(teamMalusPercent(60, [50])).toBe(0)
  })

  it('grows with the gap and is capped', () => {
    expect(teamMalusPercent(60, [40])).toBe(15)
    expect(teamMalusPercent(99, [1])).toBe(25)
  })

  it('ignores junk kept in the box', () => {
    expect(teamMalusPercent(60, [58, 57, 56, 55, 54, 1, 1, 1, 1])).toBe(0)
  })
})
