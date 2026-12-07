import { describe, expect, it } from 'vitest'
import { getZoneTheme } from './battleTheme'

describe('getZoneTheme', () => {
  it('associe un décor à une zone connue', () => {
    expect(getZoneTheme('catacombes-merdifientes').id).toBe('catacombes')
    expect(getZoneTheme('cratere-des-legends').dark).toBe(true)
  })

  it('utilise le décor de village pour les villages et le laboratoire', () => {
    expect(getZoneTheme('village-boule').id).toBe('village')
    expect(getZoneTheme('laboratory').id).toBe('village')
  })

  it('retombe sur la plaine pour une zone inconnue ou absente', () => {
    expect(getZoneTheme('inconnue').id).toBe('plaine')
    expect(getZoneTheme(undefined).id).toBe('plaine')
  })
})
