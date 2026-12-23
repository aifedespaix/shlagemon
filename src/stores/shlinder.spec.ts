import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { shlinderBanned, shlinderProfiles } from '~/data/pc/shlinder'
import { useShlinderStore } from './shlinder'

type Texts = Record<'fr' | 'en', { profiles: Record<string, unknown>, banned: Record<string, string> }>
const data = parse(readFileSync(resolve(__dirname, '../data/pc/shlinder.i18n.yml'), 'utf8')) as Texts

describe('shlinder', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('keeps the first reply of a match only', () => {
    const store = useShlinderStore()
    store.reply('marcon', 'a')
    expect(store.replies.marcon).toBeUndefined()
    store.pass('marcon')
    store.like('marcon', 1)
    store.reply('marcon', 'b')
    store.reply('marcon', 'a')
    expect(store.passed.marcon).toBeUndefined()
    expect(store.replies.marcon).toBe('b')
  })

  it('has a text in both languages for every profile and suspended account', () => {
    for (const lang of ['fr', 'en'] as const) {
      expect(Object.keys(data[lang].profiles).sort()).toEqual(shlinderProfiles.map(p => p.character.id).sort())
      expect(Object.keys(data[lang].banned).sort()).toEqual(shlinderBanned.map(c => c.id).sort())
    }
  })
})
