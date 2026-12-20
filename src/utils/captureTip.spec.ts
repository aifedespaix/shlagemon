import { describe, expect, it } from 'vitest'
import { buildCaptureLockTip, buildCaptureTip } from './captureTip'

const labels = {
  capture: 'capture',
  rarity: 'rareté',
  level: 'niveau',
  fresh: 'Nouveau',
  max: 'Max',
  shiny: 'Shiny',
}

describe('buildCaptureTip', () => {
  it('doublon : gain de rareté et niveau perdu', () => {
    const html = buildCaptureTip({
      chance: 34.2,
      duplicate: { kind: 'rarity', gain: 2, levelDelta: -2 },
      balls: 12,
      labels,
    })
    expect(html).toContain('34')
    expect(html).toContain('+2')
    expect(html).toContain('−2')
    expect(html).toContain('× 12')
  })
  it('doublon plus rare et plus haut : niveau gagné', () => {
    const html = buildCaptureTip({
      chance: 34,
      duplicate: { kind: 'rarity', gain: 5, levelDelta: 8 },
      balls: 3,
      labels,
    })
    expect(html).toContain('+8')
    expect(html).toContain('ct-l up')
  })
  it('espèce nouvelle : « Nouveau » et aucune perte', () => {
    const html = buildCaptureTip({
      chance: 50,
      duplicate: null,
      balls: 1,
      labels,
    })
    expect(html).toContain('Nouveau')
    expect(html).toContain('<div class="ct-l nil">')
  })
  it('rareté max : puces neutres', () => {
    const html = buildCaptureTip({
      chance: 50,
      duplicate: { kind: 'max' },
      balls: 1,
      labels,
    })
    expect(html).toContain('<div class="ct-r nil">')
  })
  it('verrou : texte échappé', () => {
    expect(buildCaptureLockTip('<b>x</b>')).not.toContain('<b>x')
  })
})
