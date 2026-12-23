import { defineStore } from 'pinia'
import { getMusicTrack } from '~/data/musicCatalog'
import { notifyAchievement } from '~/stores/achievements'

export type RepeatMode = 'all' | 'one'

/**
 * Playback of the Splotireichy player. It lives in a store, not in the window,
 * so the music goes on when the window is closed (the PC taskbar then shows
 * its controls). It stops when the player leaves the PC, and the music of the
 * game it had replaced comes back.
 */
export const useMusicPlayerStore = defineStore('musicPlayer', () => {
  const audio = useAudioStore()
  const library = useMusicLibraryStore()

  /** Ids of the musics being played, in order. */
  const queue = ref<string[]>([])
  const index = ref(-1)
  const status = ref<'stopped' | 'playing' | 'paused'>('stopped')
  const repeat = ref<RepeatMode>('all')
  const shuffle = ref(false)
  /** Where the queue came from, for the player to show it: an album, a playlist... */
  const source = ref('')
  /** Url of the game's music before the player took over, to bring it back. */
  let previous: string | undefined

  const currentId = computed(() => queue.value[index.value])
  const current = computed(() => currentId.value
    ? getMusicTrack(currentId.value)
    : undefined)
  const active = computed(() => status.value !== 'stopped')

  function currentSrc() {
    return (audio.currentMusic as unknown as { _src?: string } | null)?._src
  }

  function playIndex(i: number) {
    const id = queue.value[i]
    const track = id
      ? getMusicTrack(id)
      : undefined
    if (!track || !library.isUnlocked(id))
      return
    index.value = i
    status.value = 'playing'
    library.listen(id)
    // Compteur lu par la Fête de la musique.
    notifyAchievement({ type: 'tally', key: 'listen' })
    // Each track plays once, then the next one starts.
    audio.playMusic(track.url, { loop: queue.value.length === 1 && repeat.value === 'one', onEnd })
  }

  function onEnd() {
    if (status.value !== 'playing')
      return
    if (repeat.value === 'one')
      playIndex(index.value)
    else
      next()
  }

  /**
   * Plays a list of musics from the given one. Locked musics are left out.
   *
   * @param ids Ids of the musics.
   * @param start Id of the first music to play.
   * @param from Name of where the list comes from.
   */
  function play(ids: string[], start: string, from = '') {
    const playable = ids.filter(id => library.isUnlocked(id))
    const at = playable.indexOf(start)
    if (at < 0)
      return
    if (status.value === 'stopped')
      previous = currentSrc()
    if (shuffle.value) {
      const rest = playable.filter(id => id !== start)
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]]
      }
      queue.value = [start, ...rest]
      playIndex(0)
    }
    else {
      queue.value = playable
      playIndex(at)
    }
    source.value = from
  }

  /**
   * Adds a music at the end of the queue. If nothing is playing, it starts.
   *
   * @returns false when the music is locked.
   */
  function enqueue(id: string): boolean {
    if (!library.isUnlocked(id))
      return false
    if (status.value === 'stopped')
      play([id], id, '')
    else
      queue.value = [...queue.value, id]
    return true
  }

  function next() {
    if (!queue.value.length)
      return
    playIndex((index.value + 1) % queue.value.length)
  }

  function previousTrack() {
    if (!queue.value.length)
      return
    playIndex((index.value - 1 + queue.value.length) % queue.value.length)
  }

  function toggle() {
    if (status.value === 'playing') {
      audio.pauseMusic()
      status.value = 'paused'
    }
    else if (status.value === 'paused') {
      audio.resumeMusic()
      status.value = 'playing'
    }
  }

  function setShuffle(on: boolean) {
    shuffle.value = on
  }

  function cycleRepeat() {
    repeat.value = repeat.value === 'all'
      ? 'one'
      : 'all'
  }

  /** Stops the player and brings back the music of the game. */
  function stop() {
    if (status.value === 'stopped')
      return
    status.value = 'stopped'
    queue.value = []
    index.value = -1
    source.value = ''
    if (previous)
      audio.fadeToMusic(previous)
    else
      audio.stopMusic()
    previous = undefined
  }

  // The music switch of the sound settings must not restart a paused player.
  watch(() => audio.isMusicEnabled, (enabled) => {
    if (enabled && status.value === 'paused')
      audio.pauseMusic()
  })

  return {
    queue,
    index,
    status,
    repeat,
    shuffle,
    source,
    current,
    currentId,
    active,
    play,
    enqueue,
    next,
    previousTrack,
    toggle,
    setShuffle,
    cycleRepeat,
    stop,
  }
})
