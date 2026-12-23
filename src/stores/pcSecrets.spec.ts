import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { pcDocuments } from '~/data/pc/documents'
import { usePcFilesStore } from './pcFiles'
import { usePcSecretsStore } from './pcSecrets'

describe('pc secrets', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('has every found file translated', () => {
    const texts = parse(readFileSync(resolve(__dirname, '../data/pc/documents.i18n.yml'), 'utf8'))
    for (const locale of ['fr', 'en']) {
      const missing = pcDocuments.filter(d => !texts[locale][d.id.slice(4)]?.[d.kind === 'photo'
        ? 'caption'
        : 'text'] && d.kind !== 'program')
      expect(missing.map(d => d.id)).toEqual([])
    }
  })

  it('lists a found file only once it has appeared, read only', () => {
    const secrets = usePcSecretsStore()
    const files = usePcFilesStore()
    expect(files.get('doc:rules')).toBeUndefined()
    secrets.found['doc:rules'] = true
    expect(files.children('doc:found').map(n => n.id)).toEqual(['doc:rules'])
    expect(files.createText('doc:found', 'a.txt').ok).toBe(false)
    const mine = files.createText('documents', 'a.txt')
    expect(mine.ok && files.move(mine.id, 'doc:found')).toBe(false)
    files.trash('doc:rules')
    expect(files.get('doc:rules')?.parent).toBe('doc:found')
  })

  it('catches a virus once and cleans everything', () => {
    const secrets = usePcSecretsStore()
    expect(secrets.infect('toolbar')).toBe(true)
    expect(secrets.infect('toolbar')).toBe(false)
    expect(secrets.clean()).toBe(1)
    expect(secrets.infected).toEqual([])
  })
})
