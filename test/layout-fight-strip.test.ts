import { describe, expect, it } from 'vitest'
import { computeLayoutGrid } from '../src/utils/layoutGrid'

const base = {
  breakpoint: 'mobile' as const,
  showInfos: false,
  scene: 'battle' as const,
  activity: null,
  tools: ['inventory'] as const,
  railed: false,
}

describe('layoutGrid: fight strip', () => {
  it('pins the recap under the sheet, near the thumb, when a fight runs', () => {
    const grid = computeLayoutGrid({ ...base, expanded: null, fightStrip: true })
    expect(grid.rows.endsWith('auto')).toBe(true)
    expect(grid.placements.strip?.area).toBe('3 / 1 / 4 / 2')
    expect(grid.placements.inventory?.area).toBe('2 / 1 / 3 / 2')
  })

  it('keeps the recap under a sheet raised to the whole height', () => {
    const grid = computeLayoutGrid({ ...base, expanded: 'inventory', fightStrip: true })
    expect(grid.placements.strip?.area).toBe('2 / 1 / 3 / 2')
    expect(grid.placements.inventory?.area).toBe('1 / 1 / 2 / 2')
  })

  it('has no strip without a fight', () => {
    expect(computeLayoutGrid({ ...base, expanded: 'inventory' }).placements.strip).toBeUndefined()
  })

  it('puts the zone bar in its own row under the scene when no tool is open', () => {
    const grid = computeLayoutGrid({
      ...base,
      tools: [],
      expanded: null,
      fightStrip: true,
    })
    expect(grid.placements.strip?.area).toBe('2 / 1 / 3 / 2')
    expect(grid.placements.scene?.area).toBe('1 / 1 / 2 / 2')
  })
})
