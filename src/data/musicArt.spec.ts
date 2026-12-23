import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { getMusicArt } from './musicArt'
import { musicTracks } from './musicCatalog'

describe('musicArt', () => {
  it('gives every music a picture that exists', () => {
    const missing = musicTracks.filter((t) => {
      const art = getMusicArt(t.id)
      return !art || !existsSync(`public${art.src}`)
    })
    expect(missing.map(t => t.id)).toEqual([])
  })
})
