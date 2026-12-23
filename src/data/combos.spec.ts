import type { ComboContext } from './combos'
import { describe, expect, it } from 'vitest'
import { rollLure } from '~/utils/comboLure'
import { activeCombos, comboFactor, combos } from './combos'

const sober: ComboContext = {
  heldItemId: null,
  types: ['normal'],
  drunkLevel: 0,
  attackPotion: false,
  night: false,
}
function found(context: Partial<ComboContext>) {
  return activeCombos({
    ...sober,
    ...context,
  }).map(c => c.id)
}

describe('combos', () => {
  it('does nothing without a recipe', () => {
    expect(found({})).toEqual([])
    expect(found({ drunkLevel: 5 })).toEqual([])
  })

  it('tells the drunk cuckold from the sober one', () => {
    expect(found({ heldItemId: 'cuck-ring' })).toEqual(['cuckSober'])
    expect(found({ heldItemId: 'cuck-ring', drunkLevel: 1 })).toEqual(['cuckDrunk'])
  })

  it('needs the item, the state and the type together', () => {
    expect(found({
      heldItemId: 'xp-ring',
      types: ['psy'],
      drunkLevel: 1,
    })).toEqual(['barPhilosophy'])
    expect(found({
      heldItemId: 'xp-ring',
      types: ['psy'],
    })).toEqual([])
    expect(found({
      heldItemId: 'attack-amulet',
      types: ['combat'],
      drunkLevel: 2,
    })).toEqual(['barFight'])
    expect(found({
      heldItemId: 'defense-ring',
      types: ['spectre'],
      night: true,
    })).toEqual(['nightShift'])
    expect(found({
      heldItemId: 'defense-ring',
      types: ['spectre'],
      night: false,
    })).toEqual([])
  })

  it('stacks damage factors', () => {
    const active = activeCombos({
      ...sober,
      heldItemId: 'attack-ring',
      types: ['combat', 'feu'],
      drunkLevel: 2,
      attackPotion: true,
    })
    expect(comboFactor(active, 'damage')).toBeCloseTo(1.3 * 1.25)
  })

  it('lures a species of the right type only', () => {
    const active = combos.filter(c => c.id === 'pond')
    const reachable = [
      {
        id: 'a',
        types: [
          { id: 'feu' },
        ],
      },
      {
        id: 'b',
        types: [
          { id: 'eau' },
        ],
      },
    ] as never
    expect(rollLure(active, reachable, () => 0)?.base.id).toBe('b')
    expect(rollLure(active, reachable, () => 0.99)).toBeNull()
  })
})
