import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import messages from '../src/components/villageF/Tags.i18n.yml?raw'
import { VF_MISSIONS } from '../src/data/villageF'
import { VF_POSTERS, vfWalls } from '../src/data/villageFTags'

const texts = parse(messages) as Record<'fr' | 'en', { posters: Record<string, Record<string, string[]>> }>

describe('village posters', () => {
  it('gives every village twenty different posters', () => {
    for (const { id } of VF_MISSIONS) {
      const walls = vfWalls(id)
      expect(walls, id).toHaveLength(20)
      expect(new Set(walls.map(w => w.id)).size).toBe(20)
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

  it('shuffles the order from one visit to the next', () => {
    const order = (seed: number) => vfWalls('paume', () => seed).map(w => w.id)
    expect(order(0.1)).not.toEqual(order(0.9))
  })
})
