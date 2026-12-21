import { describe, expect, it } from 'vitest'
import { buildOwnedBallTip } from './ownedBallTip'

const labels = {
  owned: 'Owned',
  ownedCount: 'Owned ×3',
  notOwned: 'New',
  notOwnedHint: 'hint',
  mine: 'Yours',
  afterCapture: 'After',
  rarity: 'Rarity',
  rarityMax: 'max',
  level: 'Level',
  shiny: 'Shiny',
  notShiny: 'Not shiny',
}

describe('buildOwnedBallTip', () => {
  it('marks a new species in green with a hint', () => {
    const html = buildOwnedBallTip({
      owned: false,
      shiny: false,
      rarity: 1,
      labels,
    })
    expect(html).toContain('ob-h new')
    expect(html).toContain('hint')
  })
  it('shows rarity gain as gain and level drop as loss', () => {
    const html = buildOwnedBallTip({
      owned: true,
      shiny: false,
      rarity: 10,
      level: 30,
      after: { rarity: 15, level: 25 },
      labels,
    })
    expect(html).toContain('<b class="gain">15</b>')
    expect(html).toContain('<b class="loss">25</b>')
    expect(html).toContain('+5')
    expect(html).toContain('−5')
    expect(html).toContain('After')
  })
  it('flags shiny and max rarity', () => {
    const html = buildOwnedBallTip({
      owned: true,
      shiny: true,
      rarity: 100,
      level: 5,
      count: 3,
      labels,
    })
    expect(html).toContain('ob-chip shiny')
    expect(html).toContain('class="max"')
    expect(html).toContain('Owned ×3')
  })
})
