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
  it('reserves a row above an expanded tool when a fight runs', () => {
    const grid = computeLayoutGrid({ ...base, expanded: 'inventory', fightStrip: true })
    expect(grid.rows.startsWith('auto')).toBe(true)
    expect(grid.placements.strip?.area).toBe('1 / 1 / 2 / 2')
    expect(grid.placements.inventory?.area).toBe('2 / 1 / 4 / 2')
  })

  it('has no strip in split or without a fight', () => {
    expect(computeLayoutGrid({ ...base, expanded: null, fightStrip: true }).placements.strip).toBeUndefined()
    expect(computeLayoutGrid({ ...base, expanded: 'inventory' }).placements.strip).toBeUndefined()
  })
})
