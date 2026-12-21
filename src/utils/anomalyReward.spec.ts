import { describe, expect, it } from 'vitest'
import { shlagpurForCapture, shlagpurForKill, shlagpurForTrainer } from './anomalyReward'

describe('anomalyReward', () => {
  it('ne donne rien sous le niveau 100', () => {
    expect(shlagpurForKill(99, 200)).toBe(0)
    expect(shlagpurForCapture(50, 150)).toBe(0)
  })

  it('monte exponentiellement avec le niveau jusqu\'à 40 à 200/200', () => {
    expect(shlagpurForKill(100, 100)).toBe(1)
    expect(shlagpurForKill(150, 200)).toBe(1)
    expect(shlagpurForKill(200, 200)).toBe(40)
    expect(shlagpurForKill(199, 200)).toBe(37)
    expect(shlagpurForKill(190, 200)).toBe(20)
    expect(shlagpurForKill(170, 200)).toBe(5)
    expect(shlagpurForKill(200, 100)).toBe(20)
  })

  it('la capture vaut six victoires et le bonus de Résistance s\'applique', () => {
    expect(shlagpurForCapture(200, 200)).toBe(240)
    expect(shlagpurForKill(200, 200, 25)).toBe(50)
  })

  it('double pendant la Fach\'Hour', () => {
    expect(shlagpurForKill(200, 200, 0, true)).toBe(80)
  })

  it('un ultra shiny rapporte cinq fois plus', () => {
    expect(shlagpurForKill(200, 200, 0, false, true)).toBe(200)
  })

  it('un dresseur vaut au moins 100 combats sauvages, un roi au moins 300', () => {
    expect(shlagpurForTrainer(2, false)).toBe(300)
    expect(shlagpurForTrainer(5, false)).toBe(600)
    expect(shlagpurForTrainer(3, true)).toBe(900)
    expect(shlagpurForTrainer(2, false, 50)).toBe(450)
  })
})

describe('maîtrise de l\'espace', () => {
  it('monte avec la collection, par paliers, bornée', async () => {
    const { spaceMastery } = await import('./anomalyReward')
    expect(spaceMastery(0, 100, 0)).toBe(4)
    expect(spaceMastery(55, 100, 0)).toBeCloseTo(5.5)
    expect(spaceMastery(100, 100, 50)).toBeCloseTo(12)
    expect(spaceMastery(100, 100, 999)).toBeCloseTo(12)
  })

  it('multiplie la capture, et seulement un quart du bonus sur la victoire', async () => {
    const { shlagpurForCapture, shlagpurForKill } = await import('./anomalyReward')
    expect(shlagpurForCapture(200, 200, 0, false, false, 1)).toBe(240)
    expect(shlagpurForCapture(200, 200, 0, false, false, 6)).toBe(1440)
    expect(shlagpurForKill(200, 200, 0, false, false, 5)).toBe(80)
  })

  it('un Croa 200/200 couvre ses Master avec une bonne collection', async () => {
    const { shlagpurForCapture, spaceMastery } = await import('./anomalyReward')
    const gain = shlagpurForCapture(200, 200, 0, false, false, spaceMastery(80, 100, 6))
    expect(gain).toBeGreaterThanOrEqual(1350)
  })
})
