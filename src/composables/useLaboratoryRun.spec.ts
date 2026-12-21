import { describe, expect, it } from 'vitest'
import { useLaboratoryCombo } from '~/composables/useLaboratoryRun'
import { COMBO_WINDOW_MS } from '~/utils/laboratoryRun'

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
    c.tick(62_000 + COMBO_WINDOW_MS + 600)
    expect(c.combo.value).toBe(0)
  })

  it('sans gel, un long silence remet le combo à zéro', () => {
    const c = useLaboratoryCombo()
    c.registerKill(1_000)
    c.tick(62_000)
    expect(c.combo.value).toBe(0)
  })
})
