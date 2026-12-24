import { describe, expect, it } from 'vitest'
import { questSeries } from '../src/data/questSeries'

describe('quêtes sans performance imposée', () => {
  it('ne demande ni mode difficile, ni rang, ni sans-faute', () => {
    const skill = [
      'challenge',
      'clubrank',
      'clubfc',
      'clubhard',
      'masterwork',
      'minesfast',
    ]
    const stats = questSeries.flatMap(s => s.steps.map(step => step.stat))
    expect(stats.filter(stat => skill.includes(stat))).toEqual([])
  })
})
