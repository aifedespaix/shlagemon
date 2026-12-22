import { describe, expect, it } from 'vitest'
import { DEFAULT_FINISH_RULES, meetsFinishRules } from '../src/utils/finishRules'

const limits = {
  maxLevel: 100,
  maxRarity: 100,
  anomalyMaxLevel: 200,
  anomalyMaxRarity: 200,
  anomaly: false,
  isLineageComplete: () => true,
}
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
  it('refuse une lignée incomplète, même pour la dernière forme', () => {
    expect(meetsFinishRules(mon(), DEFAULT_FINISH_RULES, {
      ...limits,
      isLineageComplete: () => false,
    })).toBe(false)
  })
  it('propose aussi une forme intermédiaire si la lignée est complète', () => {
    const m = mon({
      base: {
        id: 'x',
        evolution: {
          base: { id: 'y' },
          condition: { type: 'lvl', value: 20 },
        },
      },
    })
    expect(meetsFinishRules(m, DEFAULT_FINISH_RULES, limits)).toBe(true)
  })
  it('gère les seuils 200 de l\'anomalie', () => {
    const rules = { ...DEFAULT_FINISH_RULES, anomalyLevel: true, anomalyRarity: true }
    expect(meetsFinishRules(mon(), rules, { ...limits, anomaly: true })).toBe(false)
    expect(meetsFinishRules(mon({ lvl: 200, rarity: 200 }), rules, { ...limits, anomaly: true })).toBe(true)
  })
  it('propose aussi un favori', () => {
    expect(meetsFinishRules(mon({ favorite: true }), DEFAULT_FINISH_RULES, limits)).toBe(true)
  })
  it('exige le shiny seulement si la règle est cochée', () => {
    expect(meetsFinishRules(mon(), { ...DEFAULT_FINISH_RULES, needShiny: true }, limits)).toBe(false)
    expect(meetsFinishRules(mon({ isShiny: true }), { ...DEFAULT_FINISH_RULES, needShiny: true }, limits)).toBe(true)
  })
  it('ne propose rien sans aucune règle', () => {
    const none = {
      lineageComplete: false,
      maxLevel: false,
      maxRarity: false,
      needShiny: false,
      needUltra: false,
    }
    expect(meetsFinishRules(mon(), none, limits)).toBe(false)
  })
})
