import type { LayoutScene } from '~/type/layout'
import { describe, expect, it } from 'vitest'
import { computeLayoutGrid } from './layoutGrid'

function scene(overrides: Partial<LayoutScene>): LayoutScene {
  return {
    breakpoint: 'mobile',
    showInfos: true,
    scene: 'village',
    activity: null,
    tools: [],
    expanded: null,
    railed: false,
    ...overrides,
  }
}

describe('computeLayoutGrid — mobile', () => {
  it('gives the whole height to the scene when no tool is open', () => {
    const grid = computeLayoutGrid(scene({}))
    expect(grid.rows).toBe('auto minmax(0, 1fr)')
    expect(grid.placements.infos?.area).toBe('1 / 1 / 2 / 2')
    expect(grid.placements.scene?.area).toBe('2 / 1 / 3 / 2')
  })

  it('splits the screen equally between the scene and the bottom tool', () => {
    const grid = computeLayoutGrid(scene({
      tools: ['map'],
    }))
    expect(grid.rows).toBe('auto minmax(0, 1fr) minmax(0, 1fr)')
    expect(grid.placements.scene?.area).toBe('2 / 1 / 3 / 2')
    expect(grid.placements.map).toEqual({ area: '3 / 1 / 4 / 2', layer: 'base', covered: false })
  })

  it('lays an activity over the scene, which stays mounted underneath', () => {
    const grid = computeLayoutGrid(scene({ activity: 'shop' }))
    expect(grid.placements.activity).toEqual({ area: '2 / 1 / 3 / 2', layer: 'activity', covered: false })
    expect(grid.placements.scene?.covered).toBe(true)
    expect(grid.placements.infos?.covered).toBe(false)
  })

  it('keeps the activity on top when a tool opens below it', () => {
    const grid = computeLayoutGrid(scene({
      activity: 'shop',
      tools: ['inventory'],
    }))
    expect(grid.placements.activity?.area).toBe('2 / 1 / 3 / 2')
    expect(grid.placements.inventory?.covered).toBe(false)
  })

  it('expands a bottom tool over the scene and keeps its row for the way back', () => {
    const grid = computeLayoutGrid(scene({
      tools: ['dex'],
      expanded: 'dex',
    }))
    expect(grid.rows).toBe('auto minmax(0, 1fr) minmax(0, 1fr)')
    expect(grid.placements.dex).toEqual({ area: '2 / 1 / 4 / 2', layer: 'expanded', covered: false })
    expect(grid.placements.scene?.covered).toBe(true)
  })

  it('shows achievements beside the scene like any other tool', () => {
    const grid = computeLayoutGrid(scene({
      tools: ['achievements'],
    }))
    expect(grid.rows).toBe('auto minmax(0, 1fr) minmax(0, 1fr)')
    expect(grid.placements.achievements?.layer).toBe('base')
    expect(grid.placements.scene?.covered).toBe(false)
  })

  it('works without the information bar', () => {
    const grid = computeLayoutGrid(scene({
      showInfos: false,
      tools: ['map'],
    }))
    expect(grid.rows).toBe('minmax(0, 1fr) minmax(0, 1fr)')
    expect(grid.placements.infos).toBeUndefined()
    expect(grid.placements.scene?.area).toBe('1 / 1 / 2 / 2')
  })
})

describe('computeLayoutGrid — desktop', () => {
  const allTools = [
    'inventory',
    'achievements',
    'map',
    'dex',
  ] as const

  it('places the panels on three columns', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools }))
    expect(grid.columns).toBe('minmax(0, calc(min(20rem, 25%) + 3.25rem)) minmax(0, 1fr) minmax(0, min(20rem, 25%))')
    expect(grid.placements.infos?.area).toBe('1 / 1 / 2 / 4')
    expect(grid.placements.inventory?.area).toBe('2 / 1 / 4 / 2')
    expect(grid.placements.achievements?.area).toBe('2 / 1 / 4 / 2')
    expect(grid.placements.scene?.area).toBe('2 / 2 / 3 / 3')
    expect(grid.placements.map?.area).toBe('3 / 2 / 4 / 3')
    expect(grid.placements.dex?.area).toBe('2 / 3 / 4 / 4')
  })

  it('reduces the left column to the rail width', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools, railed: true }))
    expect(grid.columns).toBe('3rem minmax(0, 1fr) minmax(0, min(20rem, 25%))')
    expect(grid.placements.rail?.area).toBe('2 / 1 / 4 / 2')
  })

  it('drops the side columns without content', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: [] }))
    expect(grid.columns).toBe('minmax(0, 1fr)')
    expect(grid.placements.scene?.area).toBe('2 / 1 / 4 / 2')
  })

  it('keeps the inventory usable next to the shop', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools, activity: 'shop' }))
    expect(grid.placements.activity?.area).toBe('2 / 2 / 4 / 4')
    expect(grid.placements.inventory?.covered).toBe(false)
    expect(grid.placements.dex?.covered).toBe(true)
    expect(grid.placements.scene?.covered).toBe(true)
  })

  it('keeps the dex usable next to the dojo', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools, activity: 'dojo' }))
    expect(grid.placements.activity?.area).toBe('2 / 1 / 4 / 3')
    expect(grid.placements.dex?.covered).toBe(false)
    expect(grid.placements.inventory?.covered).toBe(true)
  })

  it('narrows a span to the columns that exist', () => {
    const grid = computeLayoutGrid(scene({
      breakpoint: 'desktop',
      tools: ['map'],
      activity: 'miniGame',
    }))
    expect(grid.placements.activity?.area).toBe('2 / 1 / 4 / 2')
  })

  it('expands a tool over its neighbour column', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools, expanded: 'dex' }))
    expect(grid.placements.dex).toEqual({ area: '2 / 2 / 4 / 4', layer: 'expanded', covered: false })
    expect(grid.placements.map?.covered).toBe(true)
    expect(grid.placements.inventory?.covered).toBe(false)
  })

  it('never covers the information bar', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools, activity: 'miniGame' }))
    expect(grid.placements.infos?.covered).toBe(false)
  })
})
