import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { kings } from './kings'

const LORE_DIR = resolve(__dirname, '../../lore/characters')

describe('character writing sheets', () => {
  it.each(Object.values(kings).map(king => king.character.id))('exist for the zone king %s', (id) => {
    const path = resolve(LORE_DIR, `${id}.md`)
    expect(existsSync(path)).toBe(true)
    expect(readFileSync(path, 'utf8')).toMatch(new RegExp(`^---\\nid: ${id}\\n`))
  })
})
