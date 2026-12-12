import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { musicTracks } from '~/data/musicCatalog'
import { useMusicLibraryStore } from './musicLibrary'

describe('musicLibrary store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('keeps a music locked until it is played or discovered', () => {
    const library = useMusicLibraryStore()
    expect(library.isUnlocked('dojo')).toBe(false)
    library.hear(musicTracks.find(t => t.id === 'dojo')!.url)
    expect(library.isUnlocked('dojo')).toBe(true)
  })

  it('unlocks the musics met from the start', () => {
    const library = useMusicLibraryStore()
    expect(library.isUnlocked('character/patrick-balkanaille')).toBe(true)
    expect(library.isUnlocked('character/caillou')).toBe(true)
  })

  it('keeps a history of the last 100 listens', () => {
    const library = useMusicLibraryStore()
    for (let i = 0; i < 120; i++)
      library.listen('dojo')
    expect(library.history).toHaveLength(100)
  })

  it('manages playlists and refuses locked musics and duplicates', () => {
    const library = useMusicLibraryStore()
    const list = library.createPlaylist('  Mes bangers  ')!
    expect(list.name).toBe('Mes bangers')
    expect(library.createPlaylist('   ')).toBeNull()
    expect(library.addToPlaylist(list.id, 'dojo')).toBe(false)
    expect(library.addToPlaylist(list.id, 'character/caillou')).toBe(true)
    expect(library.addToPlaylist(list.id, 'character/caillou')).toBe(false)
    expect(library.addToPlaylist(list.id, 'character/ondejeune')).toBe(true)
    library.moveInPlaylist(list.id, 0, 1)
    expect(list.tracks).toEqual(['character/ondejeune', 'character/caillou'])
    library.removeFromPlaylist(list.id, 'character/caillou')
    expect(list.tracks).toEqual(['character/ondejeune'])
    library.deletePlaylist(list.id)
    expect(library.playlists).toHaveLength(0)
  })
})
