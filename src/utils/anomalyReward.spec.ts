import { describe, expect, it } from 'vitest'
import { shlagpurForCapture, shlagpurForKill } from './anomalyReward'

describe('anomalyReward', () => {
  it('ne donne rien sous le niveau 100', () => {
    expect(shlagpurForKill(99, 200)).toBe(0)
    expect(shlagpurForCapture(50, 150)).toBe(0)
  })

  it('va de 1 à 8 par victoire jusqu\'à 200/200', () => {
    expect(shlagpurForKill(100, 100)).toBe(2)
    expect(shlagpurForKill(200, 200)).toBe(8)
  })

  it('la capture vaut six victoires et le bonus de Résistance s\'applique', () => {
    expect(shlagpurForCapture(200, 200)).toBe(48)
    expect(shlagpurForKill(200, 200, 25)).toBe(10)
  })

  it('double pendant la Fach\'Hour', () => {
    expect(shlagpurForKill(200, 200, 0, true)).toBe(16)
  })

  it('un ultra shiny rapporte cinq fois plus', () => {
    expect(shlagpurForKill(200, 200, 0, false, true)).toBe(40)
  })
})
