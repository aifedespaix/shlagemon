import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { LINE_COUNTS, lineCharKey, pickLineIndex } from './lines'
import { CASINO_OPPONENTS } from './opponents'

const doc = parse(readFileSync(resolve(process.cwd(), 'src/utils/casino/lines.i18n.yml'), 'utf8')) as Record<string, any>

describe('répliques du casino', () => {
  it('chaque personnage a toutes ses répliques, en français et en anglais', () => {
    for (const lang of ['fr', 'en']) {
      for (const o of CASINO_OPPONENTS) {
        const entry = doc[lang][lineCharKey(o.id)]
        expect(entry, `${lang} ${o.id}`).toBeTruthy()
        for (const [scope, kinds] of Object.entries(LINE_COUNTS)) {
          for (const [kind, count] of Object.entries(kinds)) {
            for (let n = 1; n <= count; n++)
              expect(typeof entry[scope][kind][String(n)], `${lang} ${o.id} ${scope} ${kind} ${n}`).toBe('string')
          }
        }
      }
    }
  })

  it('ne répète jamais deux fois de suite la même réplique', () => {
    let prev = 0
    for (let i = 0; i < 200; i++) {
      const n = pickLineIndex('marcon', 'poker', 'raise')
      expect(n).not.toBe(prev)
      prev = n
    }
  })

  it('transforme les identifiants en clés sans tiret', () => {
    expect(lineCharKey('donald-trompe')).toBe('donaldTrompe')
    expect(lineCharKey('marcon')).toBe('marcon')
  })
})
