import type { LayoutScene } from '~/type/layout'
import { describe, expect, it } from 'vitest'
import { SIDE_WIDTH, STRIP_WIDTH } from '~/utils/sidebarLayout'
import { computeLayoutGrid } from './layoutGrid'

function scene(overrides: Partial<LayoutScene>): LayoutScene {
  return {
    breakpoint: 'mobile',
    showInfos: true,
    scene: 'village',
    activity: null,
    tools: [],
    expanded: null,
    ...overrides,
  }
}

const side = `minmax(0, ${SIDE_WIDTH})`

describe('computeLayoutGrid — mobile', () => {
  it('gives the whole height to the scene when no tool is open', () => {
    const grid = computeLayoutGrid(scene({}))
    expect(grid.rows).toBe('auto minmax(0, 1fr)')
    expect(grid.placements.infos?.area).toBe('1 / 1 / 2 / 2')
    expect(grid.placements.scene?.area).toBe('2 / 1 / 3 / 2')
  })

  it('never splits: a tool floats over the scene as a bottom sheet', () => {
    const grid = computeLayoutGrid(scene({
      tools: ['inventory'],
    }))
    expect(grid.rows).toBe('auto minmax(0, 1fr) minmax(0, 3fr)')
    // The scene keeps its whole height, dimmed under the sheet.
    expect(grid.placements.scene).toEqual({ area: '2 / 1 / 4 / 2', layer: 'base', covered: true })
    expect(grid.placements.inventory).toEqual({ area: '3 / 1 / 4 / 2', layer: 'expanded', covered: false })
  })

  it('pins the recap at the bottom, near the thumb, while a sheet is open', () => {
    const grid = computeLayoutGrid(scene({
      scene: 'battle',
      tools: ['dex'],
      fightStrip: true,
    }))
    expect(grid.rows).toBe('auto minmax(0, 1fr) minmax(0, 3fr) auto')
    expect(grid.placements.strip).toEqual({ area: '4 / 1 / 5 / 2', layer: 'expanded', covered: false })
    expect(grid.placements.scene?.area).toBe('2 / 1 / 5 / 2')
    expect(grid.placements.dex?.area).toBe('3 / 1 / 4 / 2')
  })

  it('raises the sheet to the whole height above the recap', () => {
    const grid = computeLayoutGrid(scene({
      scene: 'battle',
      tools: ['dex'],
      expanded: 'dex',
      fightStrip: true,
    }))
    expect(grid.rows).toBe('auto minmax(0, 1fr) auto')
    expect(grid.placements.dex).toEqual({ area: '2 / 1 / 3 / 2', layer: 'expanded', covered: false })
    expect(grid.placements.strip?.covered).toBe(false)
  })

  it('shows the map in full screen, in place of the scene', () => {
    const grid = computeLayoutGrid(scene({
      tools: ['map'],
    }))
    expect(grid.rows).toBe('auto minmax(0, 1fr)')
    expect(grid.placements.map).toEqual({ area: '2 / 1 / 3 / 2', layer: 'expanded', covered: false })
    expect(grid.placements.scene?.covered).toBe(true)
  })

  it('keeps the HP in sight above the map during a wild fight', () => {
    const grid = computeLayoutGrid(scene({
      scene: 'battle',
      tools: ['map'],
      fightStrip: true,
    }))
    expect(grid.rows).toBe('auto minmax(0, 1fr) auto')
    expect(grid.placements.strip?.area).toBe('3 / 1 / 4 / 2')
    expect(grid.placements.map?.area).toBe('2 / 1 / 3 / 2')
  })

  it('lays an activity over the scene, which stays mounted underneath', () => {
    const grid = computeLayoutGrid(scene({ activity: 'shop' }))
    expect(grid.placements.activity).toEqual({ area: '2 / 1 / 3 / 2', layer: 'activity', covered: false })
    expect(grid.placements.scene?.covered).toBe(true)
    expect(grid.placements.infos?.covered).toBe(false)
  })

  it('works without the information bar', () => {
    const grid = computeLayoutGrid(scene({
      showInfos: false,
      tools: ['achievements'],
    }))
    expect(grid.rows).toBe('minmax(0, 1fr) minmax(0, 3fr)')
    expect(grid.placements.infos).toBeUndefined()
    expect(grid.placements.scene?.area).toBe('1 / 1 / 3 / 2')
    expect(grid.placements.achievements?.area).toBe('2 / 1 / 3 / 2')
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
    expect(grid.columns).toBe(`${side} minmax(0, 1fr) ${side}`)
    expect(grid.placements.infos?.area).toBe('1 / 1 / 2 / 4')
    expect(grid.placements.inventory?.area).toBe('2 / 1 / 3 / 2')
    expect(grid.placements.achievements?.area).toBe('2 / 1 / 3 / 2')
    expect(grid.placements.scene?.area).toBe('2 / 2 / 3 / 3')
    expect(grid.placements.dex?.area).toBe('2 / 3 / 3 / 4')
  })

  it('never splits the center: the map replaces the scene', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools }))
    expect(grid.rows).toBe('auto minmax(0, 1fr)')
    expect(grid.placements.map).toEqual({ area: '2 / 2 / 3 / 3', layer: 'activity', covered: false })
    expect(grid.placements.scene?.covered).toBe(true)
    expect(grid.placements.inventory?.covered).toBe(false)
    expect(grid.placements.dex?.covered).toBe(false)
  })

  it('keeps the HP in sight under the map during a wild fight', () => {
    const grid = computeLayoutGrid(scene({
      breakpoint: 'desktop',
      scene: 'battle',
      tools: allTools,
      fightStrip: true,
    }))
    expect(grid.rows).toBe('auto minmax(0, 1fr) auto')
    expect(grid.placements.strip?.area).toBe('3 / 2 / 4 / 3')
    expect(grid.placements.map?.area).toBe('2 / 2 / 3 / 3')
    expect(grid.placements.inventory?.area).toBe('2 / 1 / 4 / 2')
  })

  it('reduces a put away column to a strip, on either side', () => {
    const strip = `minmax(0, ${STRIP_WIDTH})`
    const left = computeLayoutGrid(scene({
      breakpoint: 'desktop',
      tools: allTools,
      collapsed: { left: true },
    }))
    expect(left.columns).toBe(`${strip} minmax(0, 1fr) ${side}`)
    const right = computeLayoutGrid(scene({
      breakpoint: 'desktop',
      tools: allTools,
      collapsed: { right: true },
    }))
    expect(right.columns).toBe(`${side} minmax(0, 1fr) ${strip}`)
  })

  it('drops the side columns without content', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: [] }))
    expect(grid.columns).toBe('minmax(0, 1fr)')
    expect(grid.placements.scene?.area).toBe('2 / 1 / 3 / 2')
  })

  it('keeps the inventory usable next to the shop', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools, activity: 'shop' }))
    expect(grid.placements.activity?.area).toBe('2 / 2 / 3 / 4')
    expect(grid.placements.inventory?.covered).toBe(false)
    expect(grid.placements.dex?.covered).toBe(true)
    expect(grid.placements.scene?.covered).toBe(true)
  })

  it('keeps the dex usable next to the dojo', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools, activity: 'dojo' }))
    expect(grid.placements.activity?.area).toBe('2 / 1 / 3 / 3')
    expect(grid.placements.dex?.covered).toBe(false)
    expect(grid.placements.inventory?.covered).toBe(true)
  })

  it('narrows a span to the columns that exist', () => {
    const grid = computeLayoutGrid(scene({
      breakpoint: 'desktop',
      tools: ['map'],
      activity: 'miniGame',
    }))
    expect(grid.placements.activity?.area).toBe('2 / 1 / 3 / 2')
  })

  it('expands a tool over its neighbour column', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools, expanded: 'dex' }))
    expect(grid.placements.dex).toEqual({ area: '2 / 2 / 3 / 4', layer: 'expanded', covered: false })
    expect(grid.placements.map?.covered).toBe(true)
    expect(grid.placements.inventory?.covered).toBe(false)
  })

  it('never covers the information bar', () => {
    const grid = computeLayoutGrid(scene({ breakpoint: 'desktop', tools: allTools, activity: 'miniGame' }))
    expect(grid.placements.infos?.covered).toBe(false)
  })
})
