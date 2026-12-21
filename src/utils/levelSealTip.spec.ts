import { describe, expect, it } from 'vitest'
import { buildLevelSealTip, rarityTier } from './levelSealTip'

describe('levelSealTip', () => {
  it('maps rarity to tiers', () => {
    expect([1, 10, 50, 75, 90, 100, 150].map(rarityTier)).toEqual([1, 2, 3, 4, 5, 5, 6])
  })
  it('colors the header by difficulty and lists the rows', () => {
    const html = buildLevelSealTip({
      title: 'Level 12',
      rarity: { label: 'Rarity', value: 40 },
      difficulty: {
        level: 'hard',
        label: 'Hard',
        summary: 'tap a bit',
        rows: [
          { label: 'Win', value: '12 s' },
        ],
      },
    })
    expect(html).toContain('d-hard')
    expect(html).toContain('r2')
    expect(html).toContain('12 s')
  })
  it('stays plain for the player own mon', () => {
    const html = buildLevelSealTip({
      title: 'Level 3',
      rarity: { label: 'Rarity', value: 5 },
    })
    expect(html).toContain('ob-h lv own')
    expect(html).not.toContain('ob-hint')
  })
})
