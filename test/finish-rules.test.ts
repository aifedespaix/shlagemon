import { describe, expect, it } from 'vitest'
import { DEFAULT_FINISH_RULES, isFinalForm, meetsFinishRules } from '../src/utils/finishRules'

const limits = { maxLevel: 100, maxRarity: 100, anomaly: false }
function mon(over: Record<string, unknown> = {}) {
  return {
    lvl: 100,
    rarity: 100,
    isShiny: false,
    isUltra: false,
    base: { id: 'x', speciality: 'evolution2' },
    ...over,
  } as never
}

describe('finishRules', () => {
  it('propose un Shlagémon final, niveau et rareté max', () => {
    expect(meetsFinishRules(mon(), DEFAULT_FINISH_RULES, limits)).toBe(true)
  })
  it('refuse une forme évoluable', () => {
    const m = mon({
      base: {
        id: 'x',
        evolution: {
          base: { id: 'y' },
          condition: { type: 'lvl', value: 20 },
        },
      },
    })
    expect(isFinalForm(m)).toBe(false)
    expect(meetsFinishRules(m, DEFAULT_FINISH_RULES, limits)).toBe(false)
  })
  it('suit les plafonds de l\'anomalie', () => {
    expect(meetsFinishRules(mon(), DEFAULT_FINISH_RULES, { maxLevel: 200, maxRarity: 200, anomaly: true })).toBe(false)
  })
  it('exige le shiny seulement si la règle est cochée', () => {
    expect(meetsFinishRules(mon(), { ...DEFAULT_FINISH_RULES, needShiny: true }, limits)).toBe(false)
    expect(meetsFinishRules(mon({ isShiny: true }), { ...DEFAULT_FINISH_RULES, needShiny: true }, limits)).toBe(true)
  })
  it('ne propose rien sans aucune règle', () => {
    const none = {
      finalForm: false,
      maxLevel: false,
      maxRarity: false,
      needShiny: false,
      needUltra: false,
    }
    expect(meetsFinishRules(mon(), none, limits)).toBe(false)
  })
})
