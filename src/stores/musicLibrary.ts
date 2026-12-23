import type { MusicTrack } from '~/data/musicCatalog'
import { defineStore } from 'pinia'
import { kings } from '~/data/kings'
import { findMusicByUrl, getMusicTrack, musicTracks } from '~/data/musicCatalog'
import { RENAMED_IDS, renameLegacyKeys } from '~/utils/legacyKeys'

export interface MusicPlaylist {
  readonly id: string
  name: string
  tracks: string[]
  /** Picture chosen by the player (see `utils/playlistCover`), else a mosaic. */
  cover?: string
}

interface HistoryEntry {
  readonly id: string
  readonly at: number
}

const MAX_HISTORY = 100
export const MAX_PLAYLISTS = 20

/**
 * What the Splotireichy player knows: the musics the game has played, what the
 * player discovered (zones, kings, contacts: see `MusicUnlock`), what was
 * listened to in the player and the player's playlists.
 */
export const useMusicLibraryStore = defineStore('musicLibrary', () => {
  /** Musics the game has already played. */
  const heard = ref<Record<string, true>>({})
  /** Last musics listened to in the player, newest last. */
  const history = ref<HistoryEntry[]>([])
  const playlists = ref<MusicPlaylist[]>([])

  /** Records a music played by the game (called with the url it was given). */
  function hear(url: string) {
    const track = findMusicByUrl(url)
    if (track && !heard.value[track.id])
      heard.value[track.id] = true
  }

  function discovered(track: MusicTrack): boolean {
    const rule = track.unlock
    if (rule === undefined)
      return false
    if (rule === 'always')
      return true
    if (rule === 'anomaly')
      return useAnomalyStore().active
    const key = track.id.split('/').pop()!
    if (typeof rule === 'number')
      return useWildLevelStore().highestWildLevel >= rule
    if (rule === 'zone') {
      const zone = useZoneStore().zones.find(z => z.id === key)
      return !!zone && useWildLevelStore().highestWildLevel >= zone.minLevel
    }
    if (rule === 'king') {
      const zoneId = Object.keys(kings).find(id => kings[id as keyof typeof kings].character.id === key)
      if (!zoneId)
        return false
      const progress = useZoneProgressStore()
      return progress.isKingDefeated(zoneId) || progress.canFightKing(zoneId)
    }
    // contact: a Shlag Messenger contact of the cybercafé
    return useBarStore().contacts.some(c => c.patron.character.id === key)
  }

  function isUnlocked(id: string): boolean {
    const track = getMusicTrack(id)
    if (!track)
      return false
    return !!heard.value[id] || discovered(track)
  }

  const unlockedCount = computed(() => musicTracks.filter(t => isUnlocked(t.id)).length)

  /** Notes a music listened to in the player. */
  function listen(id: string) {
    heard.value[id] = true
    useStatsStore().recordPlay(id)
    history.value = [
      ...history.value,
      {
        id,
        at: Date.now(),
      },
    ].slice(-MAX_HISTORY)
  }

  function clearHistory() {
    history.value = []
  }

  function createPlaylist(name: string): MusicPlaylist | null {
    const clean = name.trim().slice(0, 40)
    if (!clean || playlists.value.length >= MAX_PLAYLISTS)
      return null
    const list: MusicPlaylist = { id: `pl-${Date.now().toString(36)}-${playlists.value.length}`, name: clean, tracks: [] }
    playlists.value.push(list)
    return list
  }

  function renamePlaylist(id: string, name: string) {
    const list = playlists.value.find(p => p.id === id)
    const clean = name.trim().slice(0, 40)
    if (list && clean)
      list.name = clean
  }

  /** Sets the picture of a playlist, or goes back to the mosaic with `null`. */
  function setPlaylistCover(id: string, cover: string | null) {
    const list = playlists.value.find(p => p.id === id)
    if (!list)
      return
    if (cover)
      list.cover = cover
    else
      delete list.cover
  }

  function deletePlaylist(id: string) {
    playlists.value = playlists.value.filter(p => p.id !== id)
  }

  /** Adds an unlocked music to a playlist, once. */
  function addToPlaylist(playlistId: string, trackId: string): boolean {
    const list = playlists.value.find(p => p.id === playlistId)
    if (!list || !isUnlocked(trackId) || list.tracks.includes(trackId))
      return false
    list.tracks.push(trackId)
    return true
  }

  function removeFromPlaylist(playlistId: string, trackId: string) {
    const list = playlists.value.find(p => p.id === playlistId)
    if (list)
      list.tracks = list.tracks.filter(t => t !== trackId)
  }

  function moveInPlaylist(playlistId: string, from: number, to: number) {
    const list = playlists.value.find(p => p.id === playlistId)
    if (!list || to < 0 || to >= list.tracks.length)
      return
    const [moved] = list.tracks.splice(from, 1)
    list.tracks.splice(to, 0, moved)
  }

  function reset() {
    heard.value = {}
    history.value = []
    playlists.value = []
  }

  return {
    heard,
    history,
    playlists,
    unlockedCount,
    hear,
    isUnlocked,
    listen,
    clearHistory,
    createPlaylist,
    renamePlaylist,
    setPlaylistCover,
    deletePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    moveInPlaylist,
    reset,
  }
}, {
  persist: {
    pick: ['heard', 'history', 'playlists'],
    afterHydrate(ctx) {
      const store = ctx.store as ReturnType<typeof useMusicLibraryStore>
      store.heard = renameLegacyKeys(store.heard, RENAMED_IDS)
    },
  },
})
