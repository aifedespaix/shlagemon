import { describe, expect, it } from 'vitest'
import { musicAlbums, musicArtists, musicFiles, musicTracks } from './musicCatalog'

describe('musicCatalog', () => {
  it('lists every music file of the game, once', () => {
    const ids = musicTracks.map(t => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect([...ids].sort()).toEqual(Object.keys(musicFiles).sort())
  })

  it('gives every track a url', () => {
    expect(musicTracks.filter(t => !t.url)).toEqual([])
  })

  it('never holds an album or an artist with a single track', () => {
    for (const album of musicAlbums)
      expect(album.tracks.length, album.name).toBeGreaterThanOrEqual(2)
    for (const artist of musicArtists) {
      const count = musicTracks.filter(t => t.artist === artist.id).length
      expect(count, artist.name).toBeGreaterThanOrEqual(2)
    }
  })
})

describe('findMusicByUrl', () => {
  it('finds a music played by its plain public path', async () => {
    const { findMusicByUrl } = await import('./musicCatalog')
    expect(findMusicByUrl('/audio/musics/shop.ogg')?.id).toBe('shop')
    expect(findMusicByUrl('/audio/musics/laboratory/battle.ogg')?.id).toBe('laboratory/battle')
    expect(findMusicByUrl('/audio/musics/games/mini-game.ogg')?.id).toBe('games/mini-game')
    expect(findMusicByUrl('/audio/musics/dojo.ogg')?.id).toBe('dojo')
  })
})
