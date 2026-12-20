import { describe, expect, it } from 'vitest'
import { hasShiny } from './shiny'

describe('hasShiny', () => {
  it('compte un shiny classique', () => {
    expect(hasShiny({ isShiny: true })).toBe(true)
  })
  it('compte un ultra shiny comme shiny', () => {
    expect(hasShiny({ isUltra: true })).toBe(true)
    expect(hasShiny({ ultraUnlocked: true })).toBe(true)
  })
  it('ne compte ni un normal ni rien', () => {
    expect(hasShiny({ isShiny: false })).toBe(false)
    expect(hasShiny(undefined)).toBe(false)
  })
})
