import { describe, expect, it } from 'vitest'
import { blankPixels, cleanName, decodePixels, encodePixels, uniqueName, withExtension } from './pcFiles'

describe('pc files utils', () => {
  it('cleans names', () => {
    expect(cleanName('  a/b\\c   d ')).toBe('abc d')
    expect(cleanName('x'.repeat(80))).toHaveLength(40)
  })

  it('makes names unique before the extension', () => {
    expect(uniqueName('a.txt', ['a.txt', 'a (2).txt'])).toBe('a (3).txt')
    expect(uniqueName('dossier', ['Dossier'])).toBe('dossier (2)')
    expect(uniqueName('b', [])).toBe('b')
  })

  it('adds an extension once', () => {
    expect(withExtension('a', '.txt')).toBe('a.txt')
    expect(withExtension('a.TXT', '.txt')).toBe('a.TXT')
  })

  it('round-trips a drawing and compresses a blank one', () => {
    const px = blankPixels()
    px[10] = 0
    px[500] = 15
    expect(Array.from(decodePixels(encodePixels(px)))).toEqual(Array.from(px))
    expect(encodePixels(blankPixels()).length).toBeLessThan(10)
  })

  it('reads garbage as a white drawing', () => {
    expect(decodePixels('???')[0]).toBe(1)
  })
})
