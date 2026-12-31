import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import raw from '../src/components/villageF/Douane.i18n.yml?raw'
import { vfGuards } from '../src/data/villageF'
import { createCustoms, SHIFT } from '../src/utils/villageF/douane'

const messages = parse(raw) as { fr: Record<string, any>, en: Record<string, any> }
const at = (lang: 'fr' | 'en', key: string) => key.split('.').reduce((node, part) => node?.[part], messages[lang] as any)

const mons = [
  { id: 'carapouffe', name: 'Carapouffe', type: 'eau' },
  { id: 'abraquemar', name: 'Abraquemar', type: 'psy' },
  { id: 'caillou', name: 'Racaillou', type: 'roche' },
]

function random(seed: number) {
  let s = seed
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
}

describe('douane du Village F', () => {
  const customs = createCustoms(mons, key => at('fr', key).length, random(3))
  const travellers = Array.from({ length: 400 }, (_, i) => customs.traveller(i % SHIFT))

  it('donne toujours trois questions avec une réponse traduisible dans les deux langues', () => {
    for (const p of travellers) {
      expect(p.asks).toHaveLength(3)
      for (const id of p.asks) {
        const answer = p.answers[id]!
        expect(at('fr', answer.key)[answer.i!]).toBeTruthy()
        expect(at('en', answer.key)[answer.i!]).toBeTruthy()
      }
    }
  })

  it('un infiltré laisse toujours au moins un indice, expliqué', () => {
    for (const p of travellers.filter(p => p.bad)) {
      expect(p.tells.length).toBeGreaterThan(0)
      for (const tell of p.tells) {
        expect(at('fr', tell.key)).toBeTruthy()
        expect(at('en', tell.key)).toBeTruthy()
      }
    }
  })

  it('un voyageur honnête a une carte conforme à son Dex', () => {
    for (const p of travellers.filter(p => !p.bad)) {
      expect(p.type).toBe(p.mon.type)
      expect(p.mirror).toBe(false)
      expect(p.hue).toBe(0)
      expect(p.head).toBe('RÉPUBLIQUE DU SHLAG')
      expect(p.level).toBeGreaterThanOrEqual(p.dexLevel)
      expect(p.mrz).toBe(p.mon.name.toUpperCase())
      expect(Object.values(p.moods)).not.toContain('facho')
      expect(Object.values(p.moods)).not.toContain('subtil')
    }
  })

  it('les contacts retirent des gardes, les fachos admis en ajoutent', () => {
    expect(vfGuards('paume', 2)).toBeLessThan(vfGuards('paume'))
    expect(vfGuards('paume', -2)).toBe(vfGuards('paume') + 2)
  })
})
