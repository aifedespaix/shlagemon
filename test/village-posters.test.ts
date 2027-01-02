import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import messages from '../src/components/villageF/Tags.i18n.yml?raw'
import { VF_MISSIONS } from '../src/data/villageF'
import { VF_POSTER_ART } from '../src/data/villageFPosterArt'
import { VF_ART_POSTERS, VF_POSTERS, vfPosterStyle, vfWalls } from '../src/data/villageFTags'

const texts = parse(messages) as Record<'fr' | 'en', {
  posters: Record<string, Record<string, string[]>>
  art: Record<string, { slogans: string[] }>
}>

describe('village posters', () => {
  it('gives every village thirty posters, in three styles', () => {
    for (const { id } of VF_MISSIONS) {
      const walls = vfWalls(id)
      expect(walls, id).toHaveLength(30)
      expect(new Set(walls.map(w => w.id)).size).toBe(30)
      const styles = walls.map(vfPosterStyle)
      expect(styles.filter(s => s === 'art')).toHaveLength(10)
      expect(styles.filter(s => s === 'text').length).toBeGreaterThanOrEqual(8)
      expect(styles.some((style, i) => style === styles[i + 1]), `${id} ${styles}`).toBe(false)
      expect(walls[0].twist).toBeFalsy()
    }
  })

  it('has a text for every poster, never twice the same', () => {
    for (const lang of ['fr', 'en'] as const) {
      const all: string[] = []
      for (const { id } of VF_MISSIONS) {
        for (const [who, count] of Object.entries(VF_POSTERS[id])) {
          expect(texts[lang].posters[id][who], `${lang} ${id} ${who}`).toHaveLength(count)
          all.push(...texts[lang].posters[id][who])
        }
      }
      expect(new Set(all).size).toBe(all.length)
    }
  })

  it('has two slogans for every drawing', () => {
    for (const lang of ['fr', 'en'] as const) {
      for (const art of Object.keys(VF_POSTER_ART)) {
        expect(texts[lang].art[art].slogans, `${lang} ${art}`).toHaveLength(2)
      }
    }
  })

  it('signs each drawing with someone of that village', () => {
    for (const { id } of VF_MISSIONS) {
      for (const by of Object.values(VF_ART_POSTERS[id]))
        expect(Object.keys(VF_POSTERS[id]), `${id} ${by}`).toContain(by)
    }
  })

  it('shuffles the order from one visit to the next', () => {
    const order = (seed: number) => vfWalls('paume', () => seed).map(w => w.id)
    expect(order(0.1)).not.toEqual(order(0.9))
  })
})
