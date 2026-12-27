<script setup lang="ts">
import type { MusicTrack } from '~/data/musicCatalog'
import { getMusicArts } from '~/data/musicArt'
import { getMusicAlbum, getMusicArtist, getMusicTrack, musicAlbums, musicArtists, musicTracks } from '~/data/musicCatalog'
import { MAX_PLAYLISTS } from '~/stores/musicLibrary'
import { resolvePlaylistCover } from '~/utils/playlistCover'

/**
 * Splotireichy: the music player of the cybercafé PCs, a parody of the big
 * green music apps. Four entries (Accueil, Artistes, Albums, Bibliothèque), a
 * search bar always at hand, pages for an artist, an album or a playlist, and
 * a play bar at the bottom. A
 * locked music shows as "???" with a line saying how to unlock it. The music
 * goes on when the window closes: the taskbar of the PC then holds the
 * controls (see `Screen.vue`).
 */
const { t, locale } = useI18n()
const library = useMusicLibraryStore()
const player = useMusicPlayerStore()
const audio = useAudioStore()
const sfx = usePcSfx()
const subscription = useSplotireichyStore()

type Tab = 'home' | 'artists' | 'albums' | 'library'
type LibraryView = 'playlists' | 'history'
interface Page { type: 'artist' | 'album' | 'playlist', id: string }
type SheetState
  = | { kind: 'track', id: string, from?: string }
    | { kind: 'picker', id: string }
    | { kind: 'new', trackId?: string }
    | { kind: 'playlist', id: string }
    | { kind: 'rename', id: string }
    | { kind: 'delete', id: string }

const tab = ref<Tab>('home')
const libraryView = ref<LibraryView>('playlists')
/** Pages opened over the current entry, the last one is shown. */
const stack = ref<Page[]>([])
const page = computed(() => stack.value[stack.value.length - 1])
const sheet = ref<SheetState | null>(null)
const showProfile = ref(false)
const query = ref('')
const nameInput = ref('')
// L'attribut `autofocus` est ignoré (avec un avertissement) quand un élément a déjà le focus.
const vFocus = {
  mounted: (input: HTMLInputElement) => input.focus(),
}
/** Playlist whose picture is being chosen, `new` for the one being created. */
const picking = ref<string | null>(null)
const newCover = ref<string | null>(null)
const notice = ref('')
const scroller = ref<HTMLElement | null>(null)
let noticeTimer: ReturnType<typeof setTimeout> | undefined

/** Secret artists (and their albums and musics) stay out until they are unlocked. */
const hidden = computed(() => new Set(musicArtists
  .filter(ar => ar.secret && !musicTracks.some(tr => tr.artist === ar.id && library.isUnlocked(tr.id)))
  .map(ar => ar.id)))
const artistList = computed(() => musicArtists.filter(ar => !hidden.value.has(ar.id)))
const albumList = computed(() => musicAlbums.filter(al => !hidden.value.has(al.artist)))
const total = computed(() => musicTracks.filter(tr => !hidden.value.has(tr.artist)).length)
const ready = computed(() => musicTracks.filter(tr => library.isUnlocked(tr.id)).length)

function say(text: string) {
  notice.value = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    notice.value = ''
  }, 2500)
}

function go(next: Tab) {
  sfx.play('pcClick')
  tab.value = next
  stack.value = []
  query.value = ''
  scroller.value?.scrollTo?.({ top: 0 })
}

function open(type: Page['type'], id: string) {
  sfx.play('pcClick')
  sheet.value = null
  stack.value = [
    ...stack.value,
    { type, id },
  ]
  scroller.value?.scrollTo?.({ top: 0 })
}

function back() {
  sfx.play('pcClick')
  stack.value = stack.value.slice(0, -1)
}

/* ---------- Names, lists and locks ---------- */

const artistName = (id: string) => getMusicArtist(id)?.name ?? ''
const albumName = (id: string) => getMusicAlbum(id)?.name ?? ''
const playlistOf = (id: string) => library.playlists.find(p => p.id === id)
const tracksOf = (ids: readonly string[]) => ids.map(id => getMusicTrack(id)).filter((x): x is MusicTrack => !!x)
const artistTracks = (id: string) => musicTracks.filter(x => x.artist === id)
const unlockedIn = (ids: readonly string[]) => ids.filter(id => library.isUnlocked(id)).length

/** Short line saying how to unlock a music. */
function lockHint(track: MusicTrack): string {
  const rule = track.unlock
  if (typeof rule === 'number')
    return t('components.pc.Player.hint.level', { n: rule })
  return t(`components.pc.Player.hint.${rule ?? 'game'}`)
}

function normalize(s: string) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

const words = computed(() => normalize(query.value).split(/\s+/).filter(Boolean))
const searching = computed(() => words.value.length > 0)
/** Every word typed is somewhere in the texts, whatever the order. */
function matches(...texts: string[]) {
  const all = normalize(texts.join(' '))
  return words.value.every(word => all.includes(word))
}
/** Titles of locked musics stay secret: the search never reads them. */
const titlesOf = (ids: readonly string[]) => tracksOf(ids).filter(x => library.isUnlocked(x.id)).map(x => x.title)

const shownArtists = computed(() => artistList.value.filter(ar => matches(
  ar.name,
  ...ar.albums.map(albumName),
  ...titlesOf(artistTracks(ar.id).map(x => x.id)),
)))
const shownAlbums = computed(() => albumList.value.filter(al => matches(al.name, artistName(al.artist), ...titlesOf(al.tracks))))
const shownTracks = computed(() => searching.value
  ? musicTracks.filter(x => library.isUnlocked(x.id) && matches(x.title, artistName(x.artist), albumName(x.album)))
  : [])
/** Which entry lists what is typed: the artists, the albums or everything. */
const results = computed(() => tab.value === 'artists' || tab.value === 'albums'
  ? tab.value
  : 'all')
const foundNothing = computed(() => {
  const artists = results.value !== 'albums' && shownArtists.value.length
  const albums = results.value !== 'artists' && shownAlbums.value.length
  const tracks = results.value === 'all' && shownTracks.value.length
  return !artists && !albums && !tracks
})
const searchLabel = computed(() => t(`components.pc.Player.search.${results.value}`))

/** Typing closes the page on top, so the results show. */
function onSearch() {
  stack.value = []
  scroller.value?.scrollTo?.({ top: 0 })
}

function clearSearch() {
  query.value = ''
}

/* ---------- Covers ---------- */

/** Pictures of a list: those of the unlocked musics, else greyed ones. */
function cover(ids: readonly string[]) {
  const open = ids.filter(id => library.isUnlocked(id))
  return {
    arts: getMusicArts(open.length ? open : ids),
    muted: ids.length > 0 && !open.length,
  }
}
/** An artist has one face, an album or a playlist a mosaic. */
function artistCover(id: string) {
  const { arts, muted } = cover(artistTracks(id).map(x => x.id))
  return {
    arts: arts.slice(0, 1),
    muted,
  }
}
const albumCover = (id: string) => cover(getMusicAlbum(id)?.tracks ?? [])
/** The picture chosen for a playlist, else the mosaic of its musics. */
function playlistCover(id: string) {
  const list = playlistOf(id)
  const art = resolvePlaylistCover(list?.cover)
  return art
    ? {
        arts: [art],
        muted: false,
      }
    : cover(list?.tracks ?? [])
}

const pickedCover = computed(() => picking.value === 'new'
  ? newCover.value ?? undefined
  : playlistOf(picking.value ?? '')?.cover)
function choosePicture(target: string) {
  sfx.play('pcClick')
  if (target !== 'new')
    sheet.value = null
  picking.value = target
}
function pickCover(picture: string | null) {
  sfx.play('gTap')
  if (picking.value === 'new')
    newCover.value = picture
  else if (picking.value)
    library.setPlaylistCover(picking.value, picture)
  picking.value = null
}
const newCoverArts = computed(() => {
  const art = resolvePlaylistCover(newCover.value ?? undefined)
  return art
    ? [art]
    : []
})
const trackCover = (id: string) => cover([id])
function countOf(ids: readonly string[]) {
  return t('components.pc.Player.count', {
    n: unlockedIn(ids),
    total: ids.length,
  })
}

const recent = computed(() => {
  const seen = new Set<string>()
  const out: MusicTrack[] = []
  for (const h of [...library.history].reverse()) {
    const tr = getMusicTrack(h.id)
    if (tr && !seen.has(h.id)) {
      seen.add(h.id)
      out.push(tr)
    }
    if (out.length >= 10)
      break
  }
  return out
})
const historyList = computed(() => [...library.history].reverse().filter(h => getMusicTrack(h.id)))
const timeFormat = computed(() => new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' }))

/* ---------- Playback ---------- */

const isCurrent = (id: string) => player.currentId === id && player.active
const isPlaying = (id: string) => player.currentId === id && player.status === 'playing'

function playFrom(ids: readonly string[], id: string, from: string) {
  if (!library.isUnlocked(id))
    return
  sfx.play('pcClick')
  // Morceau lancé depuis les résultats de recherche (quête d'Ondéjeune).
  if (searching.value)
    notifyAchievement({ type: 'tally', key: 'splotsearch' })
  if (isCurrent(id) && player.source === from)
    player.toggle()
  else
    player.play([...ids], id, from)
}

/** Plays a whole list: from its first playable music, or at random if shuffle is on. */
function playList(ids: readonly string[], from: string) {
  const playable = ids.filter(id => library.isUnlocked(id))
  if (!playable.length)
    return
  if (player.active && player.source === from) {
    sfx.play('pcClick')
    player.toggle()
    return
  }
  const start = player.shuffle
    ? playable[Math.floor(Math.random() * playable.length)]
    : playable[0]
  playFrom(ids, start, from)
}

function playRandom() {
  sfx.play('pcClick')
  player.setShuffle(true)
  const playable = musicTracks.filter(x => library.isUnlocked(x.id))
  if (playable.length) {
    const start = playable[Math.floor(Math.random() * playable.length)]
    player.play(playable.map(x => x.id), start.id, t('components.pc.Player.nav.library'))
  }
}

function listPlaying(from: string) {
  return player.status === 'playing' && player.source === from
}

function enqueue(id: string) {
  if (player.enqueue(id)) {
    sfx.play('gTap')
    say(t('components.pc.Player.queued'))
  }
  sheet.value = null
}

/* ---------- Playlists ---------- */

function openPicker(id: string) {
  sfx.play('pcClick')
  sheet.value = { kind: 'picker', id }
}

function openNew(trackId?: string) {
  if (library.playlists.length >= MAX_PLAYLISTS) {
    say(t('components.pc.Player.playlistsFull', { n: MAX_PLAYLISTS }))
    return
  }
  nameInput.value = t('components.pc.Player.defaultName', { n: library.playlists.length + 1 })
  newCover.value = null
  sheet.value = { kind: 'new', trackId }
}

function createPlaylist() {
  if (sheet.value?.kind !== 'new')
    return
  const trackId = sheet.value.trackId
  const list = library.createPlaylist(nameInput.value)
  if (!list)
    return
  sfx.play('pcOpen')
  library.setPlaylistCover(list.id, newCover.value)
  sheet.value = null
  if (trackId) {
    library.addToPlaylist(list.id, trackId)
    say(t('components.pc.Player.addedTo', { name: list.name }))
  }
  else {
    open('playlist', list.id)
  }
}

/** Adds the music to the playlist, or takes it out if it is already in. */
function togglePlaylist(playlistId: string) {
  if (sheet.value?.kind !== 'picker')
    return
  const id = sheet.value.id
  const list = playlistOf(playlistId)
  if (!list)
    return
  if (list.tracks.includes(id)) {
    library.removeFromPlaylist(playlistId, id)
    sfx.play('pcClick')
    say(t('components.pc.Player.removedFrom', { name: list.name }))
  }
  else if (library.addToPlaylist(playlistId, id)) {
    sfx.play('gTap')
    say(t('components.pc.Player.addedTo', { name: list.name }))
  }
  sheet.value = null
}

function removeFromPlaylist(playlistId: string, id: string) {
  library.removeFromPlaylist(playlistId, id)
  sheet.value = null
  say(t('components.pc.Player.removedFrom', { name: playlistOf(playlistId)?.name ?? '' }))
}

function move(playlistId: string, id: string, by: number) {
  const list = playlistOf(playlistId)
  if (!list)
    return
  const i = list.tracks.indexOf(id)
  library.moveInPlaylist(playlistId, i, i + by)
  sheet.value = null
}

function startRename(id: string) {
  nameInput.value = playlistOf(id)?.name ?? ''
  sheet.value = { kind: 'rename', id }
}

function applyRename() {
  if (sheet.value?.kind === 'rename')
    library.renamePlaylist(sheet.value.id, nameInput.value)
  sheet.value = null
}

function removePlaylist(id: string) {
  sfx.play('pcClose')
  library.deletePlaylist(id)
  sheet.value = null
  stack.value = stack.value.filter(p => !(p.type === 'playlist' && p.id === id))
}

const sheetTrack = computed(() => {
  const s = sheet.value
  return s && (s.kind === 'track' || s.kind === 'picker')
    ? getMusicTrack(s.id)
    : undefined
})
const sheetTitle = computed(() => {
  const s = sheet.value
  if (!s)
    return ''
  if (s.kind === 'track')
    return sheetTrack.value?.title ?? ''
  if (s.kind === 'picker')
    return t('components.pc.Player.addTo')
  if (s.kind === 'new')
    return t('components.pc.Player.newPlaylist')
  if (s.kind === 'rename')
    return t('components.pc.Player.rename')
  if (s.kind === 'delete')
    return t('components.pc.Player.deleteTitle')
  return playlistOf(s.id)?.name ?? ''
})

/* ---------- Progress bar and volume ---------- */

const elapsed = ref(0)
const length = ref(0)
let ticker: ReturnType<typeof setInterval> | undefined

function tick() {
  const howl = audio.currentMusic
  if (!howl || !player.active) {
    elapsed.value = 0
    length.value = 0
    return
  }
  const pos = howl.seek()
  elapsed.value = typeof pos === 'number'
    ? pos
    : 0
  length.value = howl.duration() || 0
}

function seekTo(value: number) {
  const ratio = value / 1000
  audio.currentMusic?.seek(ratio * length.value)
  tick()
}

function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

onMounted(() => {
  tick()
  ticker = setInterval(tick, 250)
})
onBeforeUnmount(() => {
  clearInterval(ticker)
  clearTimeout(noticeTimer)
})

/** Advert shown on the home page, a new one for each track played. */
const ad = computed(() => t(`components.pc.Player.ads.a${(Math.max(player.index, 0) % 14) + 1}`))
</script>

<template>
  <div class="relative h-full min-h-0 flex flex-col bg-[#0e100f] text-[#f3f6f4]">
    <PcPlayerPaywall v-if="!subscription.subscribed" />
    <PcPlayerProfile v-else-if="showProfile" @close="showProfile = false" />
    <!-- Top bar -->
    <header class="flex items-center gap-2 px-3 py-2">
      <button
        v-if="page"
        type="button"
        class="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-black/50 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#2be06a]"
        :aria-label="t('components.pc.Player.back')"
        @click="back"
      >
        <span class="i-carbon:chevron-left h-5 w-5" aria-hidden="true" />
      </button>
      <PcPlayerLogo :size="28" wordmark class="min-w-0 flex-1" />
      <button type="button" class="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-black/50 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#2be06a]" :aria-label="t('components.pc.Player.profile')" @click="sfx.play('pcClick'); showProfile = true">
        <span class="i-carbon:user-avatar-filled h-5 w-5" aria-hidden="true" />
      </button>
      <p v-tooltip="t('components.pc.Player.unlockedTitle')" class="m-0 shrink-0 text-xs text-[#9aa39d] tabular-nums">
        {{ t('components.pc.Player.unlocked', { n: ready, total }) }}
      </p>
    </header>

    <!-- Search, always at hand -->
    <div class="px-3 pb-2">
      <label class="flex items-center gap-2 rounded-full bg-[#232724] px-3 focus-within:outline-2 focus-within:outline-[#2be06a]">
        <span class="i-carbon:search h-5 w-5 shrink-0 text-[#9aa39d]" aria-hidden="true" />
        <input v-model="query" type="search" class="search min-h-10 min-w-0 flex-1 bg-transparent text-sm text-[#f3f6f4] outline-none placeholder:text-[#9aa39d]" :placeholder="searchLabel" :aria-label="searchLabel" @input="onSearch" @keydown.esc.stop="clearSearch">
        <button v-if="query" type="button" class="h-8 w-8 flex shrink-0 items-center justify-center rounded-full text-[#9aa39d] hover:text-white focus-visible:outline-2 focus-visible:outline-[#2be06a]" :aria-label="t('components.pc.Player.search.clear')" @click="clearSearch">
          <span class="i-carbon:close h-5 w-5" aria-hidden="true" />
        </button>
      </label>
    </div>

    <!-- Content -->
    <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
      <!-- Pages -->
      <template v-if="page">
        <template v-if="page.type === 'artist'">
          <section class="flex items-center gap-3 pb-3 pt-1">
            <PcPlayerCover :seed="page.id" icon="i-mdi:account-music" v-bind="artistCover(page.id)" :size="112" round />
            <div class="min-w-0">
              <p class="m-0 text-xs text-[#9aa39d] uppercase">
                {{ t('components.pc.Player.kind.artist') }}
              </p>
              <h2 class="m-0 text-xl font-extrabold leading-tight">
                {{ artistName(page.id) }}
              </h2>
              <p class="m-0 text-xs text-[#9aa39d]">
                {{ t('components.pc.Player.count', { n: unlockedIn(artistTracks(page.id).map(x => x.id)), total: artistTracks(page.id).length }) }}
              </p>
            </div>
          </section>
          <div class="flex items-center gap-3 pb-2">
            <button type="button" class="h-12 w-12 flex items-center justify-center rounded-full bg-[#2be06a] text-[#06140b] hover:bg-[#53eb86] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-white" :disabled="!unlockedIn(artistTracks(page.id).map(x => x.id))" :aria-label="listPlaying(artistName(page.id)) ? t('components.pc.Player.pause') : t('components.pc.Player.play')" @click="playList(artistTracks(page.id).map(x => x.id), artistName(page.id))">
              <span :class="listPlaying(artistName(page.id)) ? 'i-carbon:pause-filled' : 'i-carbon:play-filled-alt'" class="h-6 w-6" aria-hidden="true" />
            </button>
            <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10" :class="player.shuffle ? 'text-[#2be06a]' : 'text-[#9aa39d]'" :aria-pressed="player.shuffle" :aria-label="t('components.pc.Player.shuffle')" @click="player.setShuffle(!player.shuffle)">
              <span class="i-carbon:shuffle h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <template v-for="al in musicAlbums.filter(x => x.artist === page!.id)" :key="al.id">
            <button type="button" class="mb-1 mt-3 flex items-center gap-2 text-left text-sm font-bold hover:underline focus-visible:outline-2 focus-visible:outline-[#2be06a]" @click="open('album', al.id)">
              {{ al.name }}
              <span class="i-carbon:chevron-right h-4 w-4 text-[#9aa39d]" aria-hidden="true" />
            </button>
            <ul class="m-0 list-none p-0">
              <PcPlayerTrackRow
                v-for="(tr, i) in tracksOf(al.tracks)"
                :key="tr.id"
                :track="tr"
                :index="i + 1"
                :unlocked="library.isUnlocked(tr.id)"
                :playing="isPlaying(tr.id)"
                :current="isCurrent(tr.id)"
                :hint="lockHint(tr)"
                @play="playFrom(al.tracks, tr.id, al.name)"
                @add="openPicker(tr.id)"
                @more="sheet = { kind: 'track', id: tr.id }"
              />
            </ul>
          </template>
        </template>

        <template v-else-if="page.type === 'album'">
          <section class="flex items-center gap-3 pb-3 pt-1">
            <PcPlayerCover :seed="page.id" icon="i-mdi:album" v-bind="albumCover(page.id)" :size="112" />
            <div class="min-w-0">
              <p class="m-0 text-xs text-[#9aa39d] uppercase">
                {{ t('components.pc.Player.kind.album') }}
              </p>
              <h2 class="m-0 text-xl font-extrabold leading-tight">
                {{ albumName(page.id) }}
              </h2>
              <button type="button" class="m-0 text-xs text-[#9aa39d] hover:underline" @click="open('artist', getMusicAlbum(page.id)?.artist ?? '')">
                {{ artistName(getMusicAlbum(page.id)?.artist ?? '') }}
              </button>
              <p class="m-0 text-xs text-[#9aa39d]">
                {{ t('components.pc.Player.count', { n: unlockedIn(getMusicAlbum(page.id)?.tracks ?? []), total: getMusicAlbum(page.id)?.tracks.length ?? 0 }) }}
              </p>
            </div>
          </section>
          <div class="flex items-center gap-3 pb-2">
            <button type="button" class="h-12 w-12 flex items-center justify-center rounded-full bg-[#2be06a] text-[#06140b] hover:bg-[#53eb86] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-white" :disabled="!unlockedIn(getMusicAlbum(page.id)?.tracks ?? [])" :aria-label="listPlaying(albumName(page.id)) ? t('components.pc.Player.pause') : t('components.pc.Player.play')" @click="playList(getMusicAlbum(page.id)?.tracks ?? [], albumName(page.id))">
              <span :class="listPlaying(albumName(page.id)) ? 'i-carbon:pause-filled' : 'i-carbon:play-filled-alt'" class="h-6 w-6" aria-hidden="true" />
            </button>
            <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10" :class="player.shuffle ? 'text-[#2be06a]' : 'text-[#9aa39d]'" :aria-pressed="player.shuffle" :aria-label="t('components.pc.Player.shuffle')" @click="player.setShuffle(!player.shuffle)">
              <span class="i-carbon:shuffle h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <ul class="m-0 list-none p-0">
            <PcPlayerTrackRow
              v-for="(tr, i) in tracksOf(getMusicAlbum(page.id)?.tracks ?? [])"
              :key="tr.id"
              :track="tr"
              :index="i + 1"
              :unlocked="library.isUnlocked(tr.id)"
              :playing="isPlaying(tr.id)"
              :current="isCurrent(tr.id)"
              :hint="lockHint(tr)"
              @play="playFrom(getMusicAlbum(page!.id)?.tracks ?? [], tr.id, albumName(page!.id))"
              @add="openPicker(tr.id)"
              @more="sheet = { kind: 'track', id: tr.id }"
            />
          </ul>
        </template>

        <template v-else-if="playlistOf(page.id)">
          <section class="flex items-center gap-3 pb-3 pt-1">
            <button type="button" class="relative shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-[#2be06a]" :aria-label="t('components.pc.Player.changeCover')" @click="choosePicture(page!.id)">
              <PcPlayerCover :seed="page.id" icon="i-mdi:playlist-music" v-bind="playlistCover(page.id)" :size="112" />
              <span class="absolute bottom-1 right-1 h-8 w-8 flex items-center justify-center rounded-full bg-black/75 text-white">
                <span class="i-carbon:edit h-4 w-4" aria-hidden="true" />
              </span>
            </button>
            <div class="min-w-0">
              <p class="m-0 text-xs text-[#9aa39d] uppercase">
                {{ t('components.pc.Player.kind.playlist') }}
              </p>
              <h2 class="m-0 break-words text-xl font-extrabold leading-tight">
                {{ playlistOf(page.id)!.name }}
              </h2>
              <p class="m-0 text-xs text-[#9aa39d]">
                {{ t('components.pc.Player.tracks', { n: playlistOf(page.id)!.tracks.length }, playlistOf(page.id)!.tracks.length) }}
              </p>
            </div>
          </section>
          <div class="flex items-center gap-3 pb-2">
            <button type="button" class="h-12 w-12 flex items-center justify-center rounded-full bg-[#2be06a] text-[#06140b] hover:bg-[#53eb86] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-white" :disabled="!unlockedIn(playlistOf(page.id)!.tracks)" :aria-label="listPlaying(playlistOf(page.id)!.name) ? t('components.pc.Player.pause') : t('components.pc.Player.play')" @click="playList(playlistOf(page.id)!.tracks, playlistOf(page.id)!.name)">
              <span :class="listPlaying(playlistOf(page.id)!.name) ? 'i-carbon:pause-filled' : 'i-carbon:play-filled-alt'" class="h-6 w-6" aria-hidden="true" />
            </button>
            <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10" :class="player.shuffle ? 'text-[#2be06a]' : 'text-[#9aa39d]'" :aria-pressed="player.shuffle" :aria-label="t('components.pc.Player.shuffle')" @click="player.setShuffle(!player.shuffle)">
              <span class="i-carbon:shuffle h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full text-[#9aa39d] hover:bg-white/10 hover:text-white" :aria-label="t('components.pc.Player.more')" @click="sheet = { kind: 'playlist', id: page!.id }">
              <span class="i-carbon:overflow-menu-horizontal h-6 w-6" aria-hidden="true" />
            </button>
          </div>
          <div v-if="!playlistOf(page.id)!.tracks.length" class="flex flex-col items-center gap-2 rounded-xl bg-[#181b19] p-5 text-center">
            <span class="i-carbon:music-add h-8 w-8 text-[#9aa39d]" aria-hidden="true" />
            <p class="m-0 text-sm font-bold">
              {{ t('components.pc.Player.emptyPlaylistTitle') }}
            </p>
            <p class="m-0 text-xs text-[#9aa39d]">
              {{ t('components.pc.Player.emptyPlaylist') }}
            </p>
            <button type="button" class="rounded-full bg-[#f3f6f4] px-4 py-2 text-sm text-[#0e100f] font-bold hover:scale-105" @click="go('artists')">
              {{ t('components.pc.Player.findTracks') }}
            </button>
          </div>
          <ul class="m-0 list-none p-0">
            <PcPlayerTrackRow
              v-for="(tr, i) in tracksOf(playlistOf(page.id)!.tracks)"
              :key="tr.id"
              :track="tr"
              :index="i + 1"
              :unlocked="library.isUnlocked(tr.id)"
              :playing="isPlaying(tr.id)"
              :current="isCurrent(tr.id)"
              :subtitle="artistName(tr.artist)"
              :hint="lockHint(tr)"
              @play="playFrom(playlistOf(page!.id)!.tracks, tr.id, playlistOf(page!.id)!.name)"
              @add="openPicker(tr.id)"
              @more="sheet = { kind: 'track', id: tr.id, from: page!.id }"
            />
          </ul>
        </template>
      </template>

      <!-- Search results -->
      <template v-else-if="searching">
        <div v-if="foundNothing" class="p-3 text-center text-sm text-[#9aa39d]" role="status">
          <p class="m-0">
            {{ t('components.pc.Player.search.none', { q: query }) }}
          </p>
          <p class="m-0 mt-1 text-xs">
            {{ t('components.pc.Player.search.secret') }}
          </p>
        </div>
        <template v-if="results !== 'albums' && shownArtists.length">
          <h2 class="m-0 pb-2 pt-1 text-base font-bold">
            {{ t('components.pc.Player.views.artists') }}
          </h2>
          <ul class="grid-cards m-0 mb-4 list-none p-0">
            <li v-for="ar in shownArtists" :key="ar.id">
              <PcPlayerCard :seed="ar.id" icon="i-mdi:account-music" v-bind="artistCover(ar.id)" :title="ar.name" :subtitle="countOf(artistTracks(ar.id).map(x => x.id))" round @click="open('artist', ar.id)" />
            </li>
          </ul>
        </template>
        <template v-if="results !== 'artists' && shownAlbums.length">
          <h2 class="m-0 pb-2 pt-1 text-base font-bold">
            {{ t('components.pc.Player.views.albums') }}
          </h2>
          <ul class="grid-cards m-0 mb-4 list-none p-0">
            <li v-for="al in shownAlbums" :key="al.id">
              <PcPlayerCard :seed="al.id" icon="i-mdi:album" v-bind="albumCover(al.id)" :title="al.name" :subtitle="artistName(al.artist)" @click="open('album', al.id)" />
            </li>
          </ul>
        </template>
        <template v-if="results === 'all' && shownTracks.length">
          <h2 class="m-0 pb-1 pt-1 text-base font-bold">
            {{ t('components.pc.Player.views.titles') }}
          </h2>
          <ul class="m-0 list-none p-0">
            <PcPlayerTrackRow
              v-for="(tr, i) in shownTracks"
              :key="tr.id"
              :track="tr"
              :index="i + 1"
              :unlocked="true"
              :playing="isPlaying(tr.id)"
              :current="isCurrent(tr.id)"
              :subtitle="`${artistName(tr.artist)} · ${albumName(tr.album)}`"
              @play="playFrom(shownTracks.map(x => x.id), tr.id, t('components.pc.Player.nav.search'))"
              @add="openPicker(tr.id)"
              @more="sheet = { kind: 'track', id: tr.id }"
            />
          </ul>
        </template>
      </template>

      <!-- All the artists -->
      <template v-else-if="tab === 'artists'">
        <h1 class="m-0 pb-2 pt-1 text-xl font-extrabold">
          {{ t('components.pc.Player.views.artists') }}
          <span class="text-sm text-[#9aa39d] font-semibold">{{ artistList.length }}</span>
        </h1>
        <ul class="grid-cards m-0 list-none p-0">
          <li v-for="ar in artistList" :key="ar.id">
            <PcPlayerCard :seed="ar.id" icon="i-mdi:account-music" v-bind="artistCover(ar.id)" :title="ar.name" :subtitle="countOf(artistTracks(ar.id).map(x => x.id))" round @click="open('artist', ar.id)" />
          </li>
        </ul>
      </template>

      <!-- All the albums -->
      <template v-else-if="tab === 'albums'">
        <h1 class="m-0 pb-2 pt-1 text-xl font-extrabold">
          {{ t('components.pc.Player.views.albums') }}
          <span class="text-sm text-[#9aa39d] font-semibold">{{ albumList.length }}</span>
        </h1>
        <ul class="grid-cards m-0 list-none p-0">
          <li v-for="al in albumList" :key="al.id">
            <PcPlayerCard :seed="al.id" icon="i-mdi:album" v-bind="albumCover(al.id)" :title="al.name" :subtitle="artistName(al.artist)" :meta="countOf(al.tracks)" @click="open('album', al.id)" />
          </li>
        </ul>
      </template>

      <!-- Accueil -->
      <template v-else-if="tab === 'home'">
        <h1 class="m-0 pb-3 pt-1 text-xl font-extrabold">
          {{ t('components.pc.Player.home.title') }}
        </h1>
        <button type="button" class="mb-4 w-full flex items-center justify-center gap-2 rounded-full bg-[#2be06a] px-4 py-3 text-[#06140b] font-bold hover:bg-[#53eb86] focus-visible:outline-2 focus-visible:outline-white" @click="playRandom">
          <span class="i-carbon:shuffle h-5 w-5" aria-hidden="true" />
          {{ t('components.pc.Player.home.random') }}
        </button>

        <h2 class="m-0 pb-2 text-base font-bold">
          {{ t('components.pc.Player.home.recent') }}
        </h2>
        <p v-if="!recent.length" class="m-0 mb-4 rounded-xl bg-[#181b19] p-3 text-sm text-[#9aa39d]">
          {{ t('components.pc.Player.historyEmpty') }}
        </p>
        <ul v-else class="m-0 mb-4 flex list-none gap-2 overflow-x-auto p-0 pb-1">
          <li v-for="tr in recent" :key="tr.id" class="w-28 shrink-0">
            <PcPlayerCard :seed="tr.album" icon="i-mdi:album" v-bind="trackCover(tr.id)" :title="tr.title" :subtitle="artistName(tr.artist)" :current="isCurrent(tr.id)" :badge="isPlaying(tr.id) ? 'i-carbon:pause-filled' : undefined" @click="playFrom(recent.map(x => x.id), tr.id, t('components.pc.Player.home.recent'))" />
          </li>
        </ul>

        <template v-if="library.playlists.length">
          <h2 class="m-0 pb-2 text-base font-bold">
            {{ t('components.pc.Player.home.playlists') }}
          </h2>
          <ul class="m-0 mb-4 flex list-none gap-2 overflow-x-auto p-0 pb-1">
            <li v-for="p in library.playlists" :key="p.id" class="w-28 shrink-0">
              <PcPlayerCard :seed="p.id" icon="i-mdi:playlist-music" v-bind="playlistCover(p.id)" :title="p.name" :subtitle="t('components.pc.Player.tracks', { n: p.tracks.length }, p.tracks.length)" @click="open('playlist', p.id)" />
            </li>
          </ul>
        </template>

        <div class="flex items-baseline justify-between gap-2 pb-2">
          <h2 class="m-0 text-base font-bold">
            {{ t('components.pc.Player.home.artists') }}
          </h2>
          <button type="button" class="see-all" @click="go('artists')">
            {{ t('components.pc.Player.home.allArtists') }}
          </button>
        </div>
        <ul class="m-0 mb-4 flex list-none gap-2 overflow-x-auto p-0 pb-1">
          <li v-for="ar in artistList" :key="ar.id" class="w-28 shrink-0">
            <PcPlayerCard :seed="ar.id" icon="i-mdi:account-music" v-bind="artistCover(ar.id)" :title="ar.name" round @click="open('artist', ar.id)" />
          </li>
        </ul>

        <div class="flex items-baseline justify-between gap-2 pb-2">
          <h2 class="m-0 text-base font-bold">
            {{ t('components.pc.Player.views.albums') }}
          </h2>
          <button type="button" class="see-all" @click="go('albums')">
            {{ t('components.pc.Player.home.allAlbums') }}
          </button>
        </div>
        <ul class="m-0 mb-4 flex list-none gap-2 overflow-x-auto p-0 pb-1">
          <li v-for="al in albumList" :key="al.id" class="w-28 shrink-0">
            <PcPlayerCard :seed="al.id" icon="i-mdi:album" v-bind="albumCover(al.id)" :title="al.name" :subtitle="artistName(al.artist)" @click="open('album', al.id)" />
          </li>
        </ul>

        <aside class="border border-white/10 rounded-xl p-3">
          <p class="m-0 text-[10px] text-[#9aa39d] tracking-widest uppercase">
            {{ t('components.pc.Player.sponsored') }}
          </p>
          <p class="m-0 mt-1 text-sm text-[#cfd6d1] italic">
            {{ ad }}
          </p>
        </aside>
        <p class="mb-0 mt-3 text-xs text-[#6b736d]">
          {{ t('components.pc.Player.lockedHint') }}
        </p>
      </template>

      <!-- Bibliothèque -->
      <template v-else>
        <h1 class="m-0 pb-2 pt-1 text-xl font-extrabold">
          {{ t('components.pc.Player.nav.library') }}
        </h1>
        <div class="mb-3 flex flex-wrap gap-2" role="group">
          <button
            v-for="id in (['playlists', 'history'] as const)"
            :key="id"
            type="button"
            class="rounded-full px-3 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#2be06a]"
            :class="libraryView === id ? 'bg-[#f3f6f4] text-[#0e100f]' : 'bg-[#232724] text-[#f3f6f4] hover:bg-[#2d322f]'"
            :aria-pressed="libraryView === id"
            @click="libraryView = id; sfx.play('pcClick')"
          >
            {{ t(`components.pc.Player.views.${id}`) }}
          </button>
        </div>

        <template v-if="libraryView === 'playlists'">
          <button type="button" class="mb-2 w-full flex items-center gap-3 rounded-md p-1.5 text-left hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#2be06a]" @click="openNew()">
            <span class="h-12 w-12 flex shrink-0 items-center justify-center rounded-md bg-[#232724] text-[#2be06a]">
              <span class="i-carbon:add h-6 w-6" aria-hidden="true" />
            </span>
            <span class="text-sm font-semibold">{{ t('components.pc.Player.newPlaylist') }}</span>
          </button>
          <div v-if="!library.playlists.length" class="flex flex-col items-center gap-2 rounded-xl bg-[#181b19] p-5 text-center">
            <span class="i-mdi:playlist-music h-8 w-8 text-[#9aa39d]" aria-hidden="true" />
            <p class="m-0 text-sm font-bold">
              {{ t('components.pc.Player.playlistsEmptyTitle') }}
            </p>
            <p class="m-0 text-xs text-[#9aa39d]">
              {{ t('components.pc.Player.playlistsEmpty') }}
            </p>
            <button type="button" class="rounded-full bg-[#f3f6f4] px-4 py-2 text-sm text-[#0e100f] font-bold hover:scale-105" @click="openNew()">
              {{ t('components.pc.Player.newPlaylist') }}
            </button>
          </div>
          <ul class="m-0 list-none p-0">
            <li v-for="p in library.playlists" :key="p.id">
              <button type="button" class="w-full flex items-center gap-3 rounded-md p-1.5 text-left hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#2be06a]" @click="open('playlist', p.id)">
                <PcPlayerCover :seed="p.id" icon="i-mdi:playlist-music" v-bind="playlistCover(p.id)" :size="48" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-semibold">{{ p.name }}</span>
                  <span class="block truncate text-xs text-[#9aa39d]">{{ t('components.pc.Player.kind.playlist') }} · {{ t('components.pc.Player.tracks', { n: p.tracks.length }, p.tracks.length) }}</span>
                </span>
              </button>
            </li>
          </ul>
        </template>

        <template v-else>
          <div v-if="!historyList.length" class="flex flex-col items-center gap-2 rounded-xl bg-[#181b19] p-5 text-center">
            <span class="i-carbon:recently-viewed h-8 w-8 text-[#9aa39d]" aria-hidden="true" />
            <p class="m-0 text-sm text-[#9aa39d]">
              {{ t('components.pc.Player.historyEmpty') }}
            </p>
          </div>
          <template v-else>
            <ul class="m-0 list-none p-0">
              <PcPlayerTrackRow
                v-for="(h, i) in historyList"
                :key="`${h.id}-${h.at}-${i}`"
                :track="getMusicTrack(h.id)!"
                :unlocked="library.isUnlocked(h.id)"
                :playing="isPlaying(h.id)"
                :current="isCurrent(h.id)"
                :subtitle="artistName(getMusicTrack(h.id)!.artist)"
                :hint="lockHint(getMusicTrack(h.id)!)"
                :extra="timeFormat.format(h.at)"
                :index="i + 1"
                @play="playFrom([h.id], h.id, t('components.pc.Player.views.history'))"
                @add="openPicker(h.id)"
                @more="sheet = { kind: 'track', id: h.id }"
              />
            </ul>
            <button type="button" class="mt-2 text-xs text-[#9aa39d] underline hover:text-white" @click="library.clearHistory()">
              {{ t('components.pc.Player.historyClear') }}
            </button>
          </template>
        </template>
      </template>
    </div>

    <!-- Play bar -->
    <footer class="border-t border-white/10 bg-[#181b19] px-3 pb-1 pt-2">
      <div class="flex items-center gap-2">
        <PcPlayerCover v-if="player.current" :seed="player.current.album" icon="i-mdi:album" v-bind="trackCover(player.current.id)" :size="44" />
        <div class="min-w-0 flex-1 leading-tight">
          <template v-if="player.current">
            <p class="m-0 truncate text-sm font-bold">
              {{ player.current.title }}
            </p>
            <p class="m-0 truncate text-xs text-[#9aa39d]">
              {{ artistName(player.current.artist) }}
            </p>
          </template>
          <p v-else class="m-0 text-xs text-[#9aa39d]">
            {{ t('components.pc.Player.nothingPlaying') }}
          </p>
        </div>
        <button v-if="player.current" v-tooltip="t('components.pc.Player.addTo')" type="button" class="h-9 w-9 flex shrink-0 items-center justify-center rounded-full text-[#9aa39d] hover:text-white focus-visible:outline-2 focus-visible:outline-[#2be06a]" :aria-label="t('components.pc.Player.addTo')" @click="openPicker(player.current!.id)">
          <span class="i-carbon:add-alt h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div class="mt-1 flex items-center gap-2 text-[11px] text-[#9aa39d] tabular-nums">
        <span class="w-8 text-right">{{ clock(elapsed) }}</span>
        <UiRange
          :model-value="length ? Math.round((elapsed / length) * 1000) : 0"
          :min="0"
          :max="1000"
          accent="#2be06a"
          ring="#0e100f"
          track="rgb(255 255 255 / 0.18)"
          :format="() => clock(elapsed)"
          :disabled="!player.active"
          :aria-label="t('components.pc.Player.progress')"
          @update:model-value="seekTo"
        />
        <span class="w-8">{{ clock(length) }}</span>
      </div>

      <div class="flex items-center justify-between gap-1">
        <div class="flex items-center">
          <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#2be06a]" :class="player.shuffle ? 'text-[#2be06a]' : 'text-[#9aa39d]'" :aria-label="t('components.pc.Player.shuffle')" :aria-pressed="player.shuffle" @click="player.setShuffle(!player.shuffle)">
            <span class="i-carbon:shuffle h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-40" :disabled="!player.active" :aria-label="t('components.pc.Player.previous')" @click="player.previousTrack()">
            <span class="i-carbon:skip-back-filled h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" class="mx-1 h-10 w-10 flex items-center justify-center rounded-full bg-[#f3f6f4] text-[#0e100f] hover:scale-105 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#2be06a]" :disabled="!player.active" :aria-label="player.status === 'playing' ? t('components.pc.Player.pause') : t('components.pc.Player.play')" @click="player.toggle()">
            <span :class="player.status === 'playing' ? 'i-carbon:pause-filled' : 'i-carbon:play-filled-alt'" class="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-40" :disabled="!player.active" :aria-label="t('components.pc.Player.next')" @click="player.next()">
            <span class="i-carbon:skip-forward-filled h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#2be06a]" :class="player.repeat === 'one' ? 'text-[#2be06a]' : 'text-[#9aa39d]'" :aria-label="player.repeat === 'one' ? t('components.pc.Player.repeatOne') : t('components.pc.Player.repeatAll')" @click="player.cycleRepeat()">
            <span :class="player.repeat === 'one' ? 'i-carbon:repeat-one' : 'i-carbon:repeat'" class="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div class="flex items-center gap-1 text-[#9aa39d]">
          <span :class="audio.musicVolume === 0 ? 'i-carbon:volume-mute' : 'i-carbon:volume-up'" class="h-5 w-5 shrink-0" aria-hidden="true" />
          <UiRange
            v-model="audio.musicVolume"
            :min="0"
            :max="1"
            :step="0.05"
            accent="#2be06a"
            ring="#0e100f"
            track="rgb(255 255 255 / 0.18)"
            class="w-20 sm:w-28"
            :format="v => `${Math.round(v * 100)} %`"
            :aria-label="t('components.pc.Player.volume')"
          />
        </div>
      </div>
    </footer>

    <!-- Navigation -->
    <nav class="flex border-t border-white/10 bg-[#0e100f]" :aria-label="t('components.pc.Player.nav.label')">
      <button
        v-for="item in ([
          { id: 'home', icon: 'i-carbon:home' },
          { id: 'artists', icon: 'i-mdi:account-music' },
          { id: 'albums', icon: 'i-mdi:album' },
          { id: 'library', icon: 'i-carbon:book' },
        ] as const)"
        :key="item.id"
        type="button"
        class="min-h-12 flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-[#2be06a] focus-visible:-outline-offset-2"
        :class="tab === item.id ? 'text-[#f3f6f4]' : 'text-[#9aa39d] hover:text-white'"
        :aria-current="tab === item.id ? 'page' : undefined"
        @click="go(item.id)"
      >
        <span :class="item.icon" class="h-5 w-5" aria-hidden="true" />
        {{ t(`components.pc.Player.nav.${item.id}`) }}
      </button>
    </nav>

    <p v-if="notice" class="pointer-events-none absolute bottom-40 left-1/2 z-40 m-0 max-w-[90%] w-max rounded-full bg-[#f3f6f4] px-4 py-2 text-sm text-[#0e100f] font-semibold -translate-x-1/2" role="status">
      {{ notice }}
    </p>

    <PcPlayerCoverPicker v-if="picking" :current="pickedCover" @pick="pickCover" @close="picking = null" />

    <!-- Menus -->
    <PcPlayerSheet v-if="sheet" :title="sheetTitle" @close="sheet = null">
      <!-- A music -->
      <template v-if="sheet.kind === 'track' && sheetTrack">
        <button type="button" class="row" @click="playFrom([sheet.id], sheet.id, ''); sheet = null">
          <span class="i-carbon:play-filled-alt h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.play') }}
        </button>
        <button type="button" class="row" @click="enqueue(sheet.id)">
          <span class="i-carbon:add-filled h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.addToQueue') }}
        </button>
        <button type="button" class="row" @click="openPicker(sheet.id)">
          <span class="i-carbon:music-add h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.addTo') }}
        </button>
        <button type="button" class="row" @click="open('artist', sheetTrack.artist)">
          <span class="i-carbon:user h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.goArtist') }}
        </button>
        <button type="button" class="row" @click="open('album', sheetTrack.album)">
          <span class="i-carbon:cd-archive h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.goAlbum') }}
        </button>
        <template v-if="sheet.from && playlistOf(sheet.from)">
          <button type="button" class="row" :disabled="playlistOf(sheet.from)!.tracks.indexOf(sheet.id) === 0" @click="move(sheet.from, sheet.id, -1)">
            <span class="i-carbon:arrow-up h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.moveUp') }}
          </button>
          <button type="button" class="row" :disabled="playlistOf(sheet.from)!.tracks.indexOf(sheet.id) === playlistOf(sheet.from)!.tracks.length - 1" @click="move(sheet.from, sheet.id, 1)">
            <span class="i-carbon:arrow-down h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.moveDown') }}
          </button>
          <button type="button" class="row text-red-400" @click="removeFromPlaylist(sheet.from, sheet.id)">
            <span class="i-carbon:subtract-alt h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.removeFromPlaylist') }}
          </button>
        </template>
      </template>

      <!-- Pick a playlist -->
      <template v-else-if="sheet.kind === 'picker'">
        <button type="button" class="row" @click="openNew(sheet.id)">
          <span class="h-8 w-8 flex items-center justify-center rounded bg-[#2be06a] text-[#06140b]"><span class="i-carbon:add h-5 w-5" aria-hidden="true" /></span>{{ t('components.pc.Player.newPlaylist') }}
        </button>
        <p v-if="!library.playlists.length" class="m-0 px-3 py-2 text-xs text-[#9aa39d]">
          {{ t('components.pc.Player.playlistsEmpty') }}
        </p>
        <button v-for="p in library.playlists" :key="p.id" type="button" class="row" @click="togglePlaylist(p.id)">
          <PcPlayerCover :seed="p.id" icon="i-mdi:playlist-music" :size="32" />
          <span class="min-w-0 flex-1 truncate">{{ p.name }}</span>
          <span v-if="p.tracks.includes(sheet.id)" v-tooltip="t('components.pc.Player.alreadyIn')" class="i-carbon:checkmark-filled h-5 w-5 text-[#2be06a]" :aria-label="t('components.pc.Player.alreadyIn')" />
          <span v-else class="text-xs text-[#9aa39d]">{{ p.tracks.length }}</span>
        </button>
      </template>

      <!-- New or renamed playlist -->
      <form v-else-if="sheet.kind === 'new' || sheet.kind === 'rename'" class="flex flex-col gap-3 p-3" @submit.prevent="sheet.kind === 'new' ? createPlaylist() : applyRename()">
        <button v-if="sheet.kind === 'new'" type="button" class="flex items-center self-start gap-3 rounded-md pr-3 text-left text-sm font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#2be06a]" @click="choosePicture('new')">
          <PcPlayerCover seed="new" icon="i-mdi:image-plus" :arts="newCoverArts" :size="64" />
          {{ t('components.pc.Player.chooseCover') }}
        </button>
        <label class="text-xs text-[#9aa39d]" for="sp-name">{{ t('components.pc.Player.playlistName') }}</label>
        <input id="sp-name" v-model="nameInput" v-focus maxlength="40" class="rounded-md bg-[#0e100f] px-3 py-2 text-base text-[#f3f6f4] outline-none focus:ring-2 focus:ring-[#2be06a]" @focus="($event.target as HTMLInputElement).select()">
        <button type="submit" class="rounded-full bg-[#2be06a] px-4 py-2 text-sm text-[#06140b] font-bold hover:bg-[#53eb86] disabled:opacity-40" :disabled="!nameInput.trim()">
          {{ sheet.kind === 'new' ? t('components.pc.Player.create') : t('components.pc.Player.save') }}
        </button>
      </form>

      <!-- Playlist menu -->
      <template v-else-if="sheet.kind === 'playlist'">
        <button type="button" class="row" @click="choosePicture(sheet.id)">
          <span class="i-carbon:image h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.changeCover') }}
        </button>
        <button type="button" class="row" @click="startRename(sheet.id)">
          <span class="i-carbon:edit h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.rename') }}
        </button>
        <button type="button" class="row text-red-400" @click="sheet = { kind: 'delete', id: sheet.id }">
          <span class="i-carbon:trash-can h-5 w-5" aria-hidden="true" />{{ t('components.pc.Player.delete') }}
        </button>
      </template>

      <div v-else-if="sheet.kind === 'delete'" class="flex flex-col gap-3 p-3">
        <p class="m-0 text-sm">
          {{ t('components.pc.Player.deleteAsk', { name: playlistOf(sheet.id)?.name ?? '' }) }}
        </p>
        <button type="button" class="rounded-full bg-red-500 px-4 py-2 text-sm text-white font-bold hover:bg-red-400" @click="removePlaylist(sheet.id)">
          {{ t('components.pc.Player.delete') }}
        </button>
        <button type="button" class="rounded-full bg-[#2d322f] px-4 py-2 text-sm font-bold hover:bg-[#3a403c]" @click="sheet = null">
          {{ t('components.pc.Player.cancel') }}
        </button>
      </div>
    </PcPlayerSheet>
  </div>
</template>

<style scoped>
.grid-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(6.75rem, 1fr));
  gap: 0.5rem;
}
.see-all {
  border-radius: 0.25rem;
  font-size: 0.75rem;
  font-weight: 700;
  color: #9aa39d;
}
.see-all:hover {
  color: #fff;
  text-decoration: underline;
}
.see-all:focus-visible {
  outline: 2px solid #2be06a;
}
.search::-webkit-search-cancel-button {
  display: none;
}
.row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 2.75rem;
  width: 100%;
  padding: 0.25rem 0.75rem;
  border-radius: 0.375rem;
  text-align: left;
  font-size: 0.875rem;
}
.row:hover:not(:disabled) {
  background: rgb(255 255 255 / 0.1);
}
.row:disabled {
  opacity: 0.4;
}
.row:focus-visible {
  outline: 2px solid #2be06a;
}
</style>
