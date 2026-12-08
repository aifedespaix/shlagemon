import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { barPatrons } from './bar/patrons'
import { kings } from './kings'
import { pcPosts } from './pc/touitere'

const LORE_DIR = resolve(__dirname, '../../lore/characters')

function expectSheet(id: string) {
  const path = resolve(LORE_DIR, `${id}.md`)
  expect(existsSync(path)).toBe(true)
  expect(readFileSync(path, 'utf8')).toMatch(new RegExp(`^---\\nid: ${id}\\n`))
}

describe('character writing sheets', () => {
  it.each(Object.values(kings).map(king => king.character.id))('exist for the zone king %s', expectSheet)

  it.each([
    ...new Set(barPatrons.map(p => p.character.id)),
  ])('exist for the cybercafé contact %s', expectSheet)

  it.each([
    ...new Set(pcPosts.map(p => p.author.id)),
  ])('exist for the X author %s', expectSheet)
})
