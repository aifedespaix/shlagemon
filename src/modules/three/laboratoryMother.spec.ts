import { describe, expect, it } from 'vitest'
import { MOTHER_ENTER, MOTHER_EXIT, MOTHER_LIFE, motherPose } from './laboratoryMother'

describe('vaisseau mère du labo', () => {
  it.each([
    [1, 1],
    [-1, 1],
    [1, 0.45],
    [-1, 0.45],
  ] as const)('côté %i, largeur %f : reste devant le joueur pendant tout le combat', (side, width) => {
    // Demi-largeur visible à cette distance : environ 140 sur un écran large, 40 sur un téléphone.
    for (let age = MOTHER_ENTER; age <= MOTHER_LIFE - MOTHER_EXIT; age += 0.1)
      expect(Math.abs(motherPose(age, side, width).x)).toBeLessThan(25 * width)
  })

  it('arrive d\'un côté, repart de l\'autre, sans jamais sauter', () => {
    expect(motherPose(0, 1, 1).x).toBeGreaterThan(200)
    expect(motherPose(MOTHER_LIFE, 1, 1).x).toBeLessThan(-200)
    for (let age = 0; age < MOTHER_LIFE; age += 1 / 60)
      expect(Math.abs(motherPose(age + 1 / 60, 1, 1).x - motherPose(age, 1, 1).x)).toBeLessThan(2.5)
  })
})
