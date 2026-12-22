import { describe, expect, it } from 'vitest'
import { BURST_SHOTS, planBurst } from './laboratoryGatling'

describe('rafale du tireur automatique', () => {
  it.each([1, 2, 3, 5, 8, 10, 12])('%i cibles : chacune meurt une seule fois, dans l\'ordre', (targets) => {
    const plan = planBurst(targets)
    expect(plan.length).toBe(Math.max(BURST_SHOTS, targets))
    expect(plan.filter(shot => shot.lethal).map(shot => shot.target)).toEqual(Array.from({ length: targets }, (_, i) => i))
  })

  it('sans cible, la rafale part dans le vide', () => {
    expect(planBurst(0)).toEqual(Array.from({ length: BURST_SHOTS }, () => ({ target: -1, lethal: false })))
  })
})
