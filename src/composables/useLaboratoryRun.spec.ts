import { describe, expect, it } from 'vitest'
import { useLaboratoryCombo } from '~/composables/useLaboratoryRun'
import { COMBO_DECAY_STEP_MS, COMBO_MISS_PENALTY, COMBO_WINDOW_MS, comboMissPenalty, comboMultiplier } from '~/utils/laboratoryRun'

describe('combo du laboratoire pendant un dialogue', () => {
  it('se fige pendant la pause et reprend intact', () => {
    const c = useLaboratoryCombo()
    c.registerKill(1_000)
    c.registerKill(1_500)
    c.freeze(2_000)
    // Dialogue d'une minute : sans gel, le combo serait perdu.
    c.thaw(62_000)
    c.tick(62_000 + COMBO_WINDOW_MS - 600)
    expect(c.combo.value).toBe(2)
    c.tick(62_000 + COMBO_WINDOW_MS + COMBO_DECAY_STEP_MS * 2 + 10)
    expect(c.combo.value).toBe(0)
  })

  it('redescend progressivement après la fenêtre au lieu de tomber à zéro', () => {
    const c = useLaboratoryCombo()
    for (let i = 0; i < 12; i++)
      c.registerKill(1_000 + i * 100)
    const last = 1_000 + 11 * 100
    c.tick(last + COMBO_WINDOW_MS - 1)
    expect(c.combo.value).toBe(12)
    c.tick(last + COMBO_WINDOW_MS + COMBO_DECAY_STEP_MS * 3 + 5)
    expect(c.combo.value).toBe(9)
    // Un nouveau kill repart du combo restant.
    c.registerKill(last + COMBO_WINDOW_MS + COMBO_DECAY_STEP_MS * 3 + 6)
    expect(c.combo.value).toBe(10)
  })

  it('un tir dans le vide retire seulement quelques points', () => {
    const c = useLaboratoryCombo()
    for (let i = 0; i < 14; i++)
      c.registerKill(1_000 + i * 50)
    c.registerMiss()
    expect(c.combo.value).toBe(14 - COMBO_MISS_PENALTY)
    c.registerMiss()
    expect(c.combo.value).toBe(0)
  })

  it('plus le combo est haut, plus un raté coûte', () => {
    expect(comboMissPenalty(5)).toBe(10)
    expect(comboMissPenalty(40)).toBe(10)
    expect(comboMissPenalty(80)).toBe(20)
    expect(comboMissPenalty(100)).toBe(25)
    expect(comboMultiplier(34)).toBe(4)
    expect(comboMultiplier(35)).toBe(5)
    expect(comboMultiplier(100)).toBe(10)
    const c = useLaboratoryCombo()
    for (let i = 0; i < 100; i++)
      c.registerKill(1_000 + i * 10)
    c.registerMiss()
    expect(c.combo.value).toBe(75)
  })

  it('sans gel, un très long silence finit à zéro', () => {
    const c = useLaboratoryCombo()
    c.registerKill(1_000)
    c.tick(62_000)
    expect(c.combo.value).toBe(0)
  })

  it('refresh remet la fenêtre à son maximum sans changer la valeur', () => {
    const c = useLaboratoryCombo()
    c.registerKill(1_000)
    c.registerKill(1_200)
    c.refresh(1_000 + COMBO_WINDOW_MS - 100)
    c.tick(1_000 + COMBO_WINDOW_MS + COMBO_DECAY_STEP_MS * 3)
    expect(c.combo.value).toBe(2)
    expect(c.remainingRatio.value).toBeGreaterThan(0)
  })
})
