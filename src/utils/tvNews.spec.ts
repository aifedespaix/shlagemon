import { describe, expect, it } from 'vitest'
import { tvHeadlines } from './tvNews'

const none = {
  kings: 0,
  captures: 0,
  shiny: 0,
  burnouts: 0,
  casinoLosses: 0,
  fleeing: 0,
  badges: 0,
  anomaly: false,
  bossDefeated: false,
}

describe('tvHeadlines', () => {
  it('a toujours quelque chose à dire', () => {
    expect(tvHeadlines(none)).toEqual(['quiet'])
  })

  it('suit ce qu\'a fait le joueur', () => {
    expect(tvHeadlines({ ...none, kings: 5, shiny: 2 })).toEqual(['kings', 'shiny'])
  })

  it('après le boss, ne parle plus de l\'anomalie au présent', () => {
    expect(tvHeadlines({ ...none, anomaly: true, bossDefeated: true })).toEqual(['boss'])
  })
})
