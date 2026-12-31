import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useArenaStore } from '../src/stores/arena'
import { forecastDuel } from '../src/utils/arenaForecast'

describe('ordre de l\'équipe d\'arène', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('échange deux rangs, et déplace vers un rang vide', () => {
    const arena = useArenaStore()
    arena.selections = ['a', 'b', null]
    arena.swapPlayers(0, 1)
    expect(arena.selections).toEqual(['b', 'a', null])
    arena.swapPlayers(0, 2)
    expect(arena.selections).toEqual([null, 'a', 'b'])
    arena.swapPlayers(0, 9)
    expect(arena.selections).toEqual([null, 'a', 'b'])
  })

  it('choisir un Shlagémon déjà placé échange les deux places', () => {
    const arena = useArenaStore()
    arena.selections = ['a', 'b']
    arena.selectPlayer(0, 'b')
    expect(arena.selections).toEqual(['b', 'a'])
  })
})

describe('pronostic d\'un duel', () => {
  const side = {
    attack: 100,
    defense: 100,
    hp: 500,
    types: ['normal'] as const,
    shiny: false,
  }
  const base = {
    globalBonus: 1,
    musicBonus: 1,
    tempo: 1,
    tickMs: 500,
  }

  it('annonce serré à forces égales, gagné ou perdu sinon', () => {
    expect(forecastDuel({ ...base, ally: side, foe: side }).verdict).toBe('close')
    expect(forecastDuel({
      ...base,
      ally: { ...side, hp: 900 },
      foe: side,
    }).verdict).toBe('win')
    expect(forecastDuel({
      ...base,
      ally: side,
      foe: { ...side, hp: 900 },
    }).verdict).toBe('lose')
  })

  it('compte les potions de soin adverses', () => {
    const forecast = forecastDuel({
      ...base,
      ally: side,
      foe: { ...side, heals: 2, healPercent: 50 },
    })
    expect(forecast.verdict).toBe('lose')
  })
})
