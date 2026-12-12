<script setup lang="ts">
import type { MusicTrack } from '~/data/musicCatalog'
import { getMusicAlbum, getMusicArtist, getMusicTrack, musicAlbums, musicArtists, musicTracks } from '~/data/musicCatalog'
import { MAX_PLAYLISTS } from '~/stores/musicLibrary'

/**
 * Splotireichy: the music player of the cybercafé PCs. Library by artist,
 * album and title (a locked music shows as "???"), listening history and
 * playlists. The music goes on when the window closes: the taskbar of the PC
 * then holds the controls (see `Screen.vue`).
 */
const { t, locale } = useI18n()
const library = useMusicLibraryStore()
const player = useMusicPlayerStore()
const sfx = usePcSfx()

type Tab = 'library' | 'history' | 'playlists'
type LibraryView = 'artists' | 'albums' | 'titles'
const tab = ref<Tab>('library')
const view = ref<LibraryView>('artists')
/** Artist or album opened in the library, or playlist opened in the playlists. */
const openArtist = ref<string | null>(null)
const openAlbum = ref<string | null>(null)
const openPlaylist = ref<string | null>(null)

const ready = computed(() => musicTracks.filter(tr => library.isUnlocked(tr.id)).length)

function go(next: Tab) {
  sfx.play('pcClick')
  tab.value = next
}

function chooseView(next: LibraryView) {
  sfx.play('pcClick')
  view.value = next
  openArtist.value = null
  openAlbum.value = null
}

function back() {
  sfx.play('pcClick')
  if (tab.value === 'playlists')
    openPlaylist.value = null
  else if (openAlbum.value)
    openAlbum.value = null
  else
    openArtist.value = null
}

const canGoBack = computed(() => tab.value === 'playlists'
  ? !!openPlaylist.value
  : !!(openArtist.value || openAlbum.value))

/** Musics listed by the library, for the current artist, album or view. */
const listed = computed<MusicTrack[]>(() => {
  if (openAlbum.value) {
    const album = getMusicAlbum(openAlbum.value)
    return (album?.tracks ?? []).map(id => getMusicTrack(id)).filter((x): x is MusicTrack => !!x)
  }
  return []
})

const albumsOfArtist = computed(() => musicAlbums.filter(a => a.artist === openArtist.value))
const artistName = (id: string) => getMusicArtist(id)?.name ?? ''
const albumName = (id: string) => getMusicAlbum(id)?.name ?? ''

function unlockedIn(ids: readonly string[]) {
  return ids.filter(id => library.isUnlocked(id)).length
}

/* ---------- Playback ---------- */

function playFrom(ids: readonly string[], id: string, from: string) {
  if (!library.isUnlocked(id))
    return
  sfx.play('pcClick')
  if (player.currentId === id && player.active)
    player.toggle()
  else
    player.play([...ids], id, from)
}

/* ---------- Playlists ---------- */

const newName = ref('')
const creating = ref(false)
const renaming = ref(false)
const renameValue = ref('')
const playlist = computed(() => library.playlists.find(p => p.id === openPlaylist.value))
/** Track waiting to be added to a playlist (the menu is open). */
const menuTrack = ref<string | null>(null)
const notice = ref('')
let noticeTimer: ReturnType<typeof setTimeout> | undefined

function say(text: string) {
  notice.value = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    notice.value = ''
  }, 2500)
}
onBeforeUnmount(() => clearTimeout(noticeTimer))

function createPlaylist() {
  const list = library.createPlaylist(newName.value)
  if (!list)
    return
  sfx.play('pcOpen')
  newName.value = ''
  creating.value = false
  if (menuTrack.value) {
    library.addToPlaylist(list.id, menuTrack.value)
    say(t('components.pc.Player.addedTo', { name: list.name }))
    menuTrack.value = null
  }
  else {
    openPlaylist.value = list.id
  }
}

function addTo(playlistId: string) {
  if (!menuTrack.value)
    return
  const name = library.playlists.find(p => p.id === playlistId)?.name ?? ''
  if (library.addToPlaylist(playlistId, menuTrack.value)) {
    sfx.play('gTap')
    say(t('components.pc.Player.addedTo', { name }))
  }
  else {
    sfx.play('gWrong')
    say(t('components.pc.Player.alreadyIn'))
  }
  menuTrack.value = null
}

function startRename() {
  renameValue.value = playlist.value?.name ?? ''
  renaming.value = true
}

function applyRename() {
  if (openPlaylist.value)
    library.renamePlaylist(openPlaylist.value, renameValue.value)
  renaming.value = false
}

function removePlaylist() {
  if (!openPlaylist.value)
    return
  sfx.play('pcClose')
  library.deletePlaylist(openPlaylist.value)
  openPlaylist.value = null
}

const timeFormat = computed(() => new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' }))
const historyList = computed(() => [...library.history].reverse())

/** Advert line shown under the title, a new one for each track played. */
const ad = computed(() => t(`components.pc.Player.ads.a${(Math.max(player.index, 0) % 8) + 1}`))
</script>

<template>
  <div class="relative h-full min-h-0 flex flex-col bg-stone-950 text-stone-100">
    <header class="flex items-center gap-2 border-b border-white/10 bg-stone-900 px-3 py-2">
      <span class="h-8 w-8 flex shrink-0 items-center justify-center rounded-full bg-amber-500 text-stone-900">
        <span class="i-mdi:food-hot-dog h-5 w-5" aria-hidden="true" />
      </span>
      <div class="min-w-0 flex-1 leading-tight">
        <p class="m-0 text-base font-bold tracking-wide">
          {{ t('components.pc.Player.name') }}
        </p>
        <p class="m-0 truncate text-[11px] text-stone-400 italic">
          {{ t('components.pc.Player.tagline') }}
        </p>
      </div>
      <p class="m-0 shrink-0 text-xs text-amber-400 tabular-nums">
        {{ t('components.pc.Player.unlocked', { n: ready, total: musicTracks.length }) }}
      </p>
    </header>

    <nav class="flex border-b border-white/10 bg-stone-900" role="tablist">
      <button
        v-for="id in (['library', 'history', 'playlists'] as const)"
        :key="id"
        type="button"
        role="tab"
        class="min-h-10 flex-1 border-b-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 focus-visible:-outline-offset-2"
        :class="tab === id ? 'border-amber-500 text-amber-400' : 'border-transparent text-stone-400'"
        :aria-selected="tab === id"
        @click="go(id)"
      >
        {{ t(`components.pc.Player.tabs.${id}`) }}
      </button>
    </nav>

    <div class="min-h-0 flex-1 overflow-y-auto p-2">
      <button
        v-if="canGoBack"
        type="button"
        class="mb-2 flex items-center gap-1 text-sm text-amber-400 focus-visible:outline-2 focus-visible:outline-amber-400"
        @click="back"
      >
        <span class="i-carbon:arrow-left" aria-hidden="true" />
        {{ t('components.pc.Player.back') }}
      </button>

      <!-- Library -->
      <template v-if="tab === 'library'">
        <div v-if="!openArtist && !openAlbum" class="mb-2 flex gap-1" role="group">
          <button
            v-for="id in (['artists', 'albums', 'titles'] as const)"
            :key="id"
            type="button"
            class="rounded-full px-3 py-1 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-amber-400"
            :class="view === id ? 'bg-amber-500 text-stone-900' : 'bg-white/10 text-stone-200'"
            :aria-pressed="view === id"
            @click="chooseView(id)"
          >
            {{ t(`components.pc.Player.views.${id}`) }}
          </button>
        </div>

        <ul v-if="openAlbum" class="m-0 list-none p-0">
          <li class="mb-1 px-1 text-sm font-bold">
            {{ albumName(openAlbum) }}
            <span class="text-stone-400 font-normal"> · {{ artistName(getMusicAlbum(openAlbum)?.artist ?? '') }}</span>
          </li>
          <PcPlayerTrackRow
            v-for="tr in listed"
            :key="tr.id"
            :track="tr"
            :unlocked="library.isUnlocked(tr.id)"
            :playing="player.currentId === tr.id && player.status === 'playing'"
            :current="player.currentId === tr.id && player.active"
            @play="playFrom(listed.map(x => x.id), tr.id, albumName(openAlbum!))"
            @add="menuTrack = tr.id"
          />
        </ul>

        <ul v-else-if="openArtist" class="m-0 flex flex-col list-none gap-1 p-0">
          <li v-for="al in albumsOfArtist" :key="al.id">
            <button
              type="button"
              class="w-full flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-left hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-400"
              @click="openAlbum = al.id; sfx.play('pcClick')"
            >
              <span class="i-mdi:album h-6 w-6 shrink-0 text-amber-400" aria-hidden="true" />
              <span class="min-w-0 flex-1 truncate font-semibold">{{ al.name }}</span>
              <span class="text-xs text-stone-400 tabular-nums">{{ unlockedIn(al.tracks) }} / {{ al.tracks.length }}</span>
            </button>
          </li>
        </ul>

        <ul v-else-if="view === 'artists'" class="m-0 flex flex-col list-none gap-1 p-0">
          <li v-for="ar in musicArtists" :key="ar.id">
            <button
              type="button"
              class="w-full flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-left hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-400"
              @click="openArtist = ar.id; sfx.play('pcClick')"
            >
              <span class="i-mdi:account-music h-6 w-6 shrink-0 text-amber-400" aria-hidden="true" />
              <span class="min-w-0 flex-1">
                <span class="block truncate font-semibold">{{ ar.name }}</span>
                <span class="block text-xs text-stone-400">{{ ar.albums.length }} {{ t('components.pc.Player.views.albums') }}</span>
              </span>
              <span class="text-xs text-stone-400 tabular-nums">{{ unlockedIn(musicTracks.filter(x => x.artist === ar.id).map(x => x.id)) }} / {{ musicTracks.filter(x => x.artist === ar.id).length }}</span>
            </button>
          </li>
        </ul>

        <ul v-else-if="view === 'albums'" class="m-0 flex flex-col list-none gap-1 p-0">
          <li v-for="al in musicAlbums" :key="al.id">
            <button
              type="button"
              class="w-full flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-left hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-400"
              @click="openAlbum = al.id; sfx.play('pcClick')"
            >
              <span class="i-mdi:album h-6 w-6 shrink-0 text-amber-400" aria-hidden="true" />
              <span class="min-w-0 flex-1">
                <span class="block truncate font-semibold">{{ al.name }}</span>
                <span class="block truncate text-xs text-stone-400">{{ artistName(al.artist) }}</span>
              </span>
              <span class="text-xs text-stone-400 tabular-nums">{{ unlockedIn(al.tracks) }} / {{ al.tracks.length }}</span>
            </button>
          </li>
        </ul>

        <ul v-else class="m-0 list-none p-0">
          <PcPlayerTrackRow
            v-for="tr in musicTracks"
            :key="tr.id"
            :track="tr"
            show-album
            :album-label="albumName(tr.album)"
            :unlocked="library.isUnlocked(tr.id)"
            :playing="player.currentId === tr.id && player.status === 'playing'"
            :current="player.currentId === tr.id && player.active"
            @play="playFrom(musicTracks.map(x => x.id), tr.id, t('components.pc.Player.views.titles'))"
            @add="menuTrack = tr.id"
          />
        </ul>
        <p class="mt-3 text-xs text-stone-500">
          {{ t('components.pc.Player.lockedHint') }}
        </p>
      </template>

      <!-- History -->
      <template v-else-if="tab === 'history'">
        <p v-if="!historyList.length" class="m-0 p-3 text-sm text-stone-400">
          {{ t('components.pc.Player.historyEmpty') }}
        </p>
        <template v-else>
          <ul class="m-0 list-none p-0">
            <PcPlayerTrackRow
              v-for="(h, i) in historyList"
              :key="`${h.id}-${h.at}-${i}`"
              :track="getMusicTrack(h.id)!"
              :unlocked="true"
              :playing="player.currentId === h.id && player.status === 'playing'"
              :current="player.currentId === h.id && player.active"
              :extra="timeFormat.format(h.at)"
              @play="playFrom([h.id], h.id, t('components.pc.Player.tabs.history'))"
              @add="menuTrack = h.id"
            />
          </ul>
          <button type="button" class="mt-2 text-xs text-stone-400 underline" @click="library.clearHistory()">
            {{ t('components.pc.Player.historyClear') }}
          </button>
        </template>
      </template>

      <!-- Playlists -->
      <template v-else>
        <template v-if="!playlist">
          <p v-if="!library.playlists.length" class="m-0 p-1 text-sm text-stone-400">
            {{ t('components.pc.Player.playlistsEmpty') }}
          </p>
          <ul class="m-0 flex flex-col list-none gap-1 p-0">
            <li v-for="p in library.playlists" :key="p.id">
              <button
                type="button"
                class="w-full flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-left hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-400"
                @click="openPlaylist = p.id; sfx.play('pcClick')"
              >
                <span class="i-mdi:playlist-music h-6 w-6 shrink-0 text-amber-400" aria-hidden="true" />
                <span class="min-w-0 flex-1 truncate font-semibold">{{ p.name }}</span>
                <span class="text-xs text-stone-400">{{ t('components.pc.Player.tracks', { n: p.tracks.length }, p.tracks.length) }}</span>
              </button>
            </li>
          </ul>
          <form v-if="creating" class="mt-2 flex gap-1" @submit.prevent="createPlaylist">
            <input v-model="newName" maxlength="40" class="min-w-0 flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm" :placeholder="t('components.pc.Player.playlistName')" :aria-label="t('components.pc.Player.playlistName')" autofocus>
            <button type="submit" class="rounded-lg bg-amber-500 px-3 text-sm text-stone-900 font-bold">
              {{ t('components.pc.Player.create') }}
            </button>
          </form>
          <button
            v-else-if="library.playlists.length < MAX_PLAYLISTS"
            type="button"
            class="mt-2 flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-sm text-stone-900 font-bold"
            @click="creating = true"
          >
            <span class="i-carbon:add" aria-hidden="true" />
            {{ t('components.pc.Player.newPlaylist') }}
          </button>
        </template>
        <template v-else>
          <div class="mb-2 flex items-center gap-2">
            <form v-if="renaming" class="min-w-0 flex flex-1 gap-1" @submit.prevent="applyRename">
              <input v-model="renameValue" maxlength="40" class="min-w-0 flex-1 rounded-lg bg-white/10 px-3 py-1.5 text-sm" :aria-label="t('components.pc.Player.playlistName')">
              <button type="submit" class="rounded-lg bg-amber-500 px-3 text-sm text-stone-900 font-bold">
                OK
              </button>
            </form>
            <h3 v-else class="m-0 min-w-0 flex-1 truncate text-base">
              {{ playlist.name }}
            </h3>
            <button type="button" class="text-xs text-stone-300 underline" @click="startRename">
              {{ t('components.pc.Player.rename') }}
            </button>
            <button type="button" class="text-xs text-red-400 underline" @click="removePlaylist">
              {{ t('components.pc.Player.delete') }}
            </button>
          </div>
          <p v-if="!playlist.tracks.length" class="m-0 text-sm text-stone-400">
            {{ t('components.pc.Player.emptyPlaylist') }}
          </p>
          <ul class="m-0 list-none p-0">
            <PcPlayerTrackRow
              v-for="(id, i) in playlist.tracks"
              :key="id"
              :track="getMusicTrack(id)!"
              :unlocked="library.isUnlocked(id)"
              :playing="player.currentId === id && player.status === 'playing'"
              :current="player.currentId === id && player.active"
              removable
              @play="playFrom(playlist.tracks, id, playlist.name)"
              @remove="library.removeFromPlaylist(playlist.id, id)"
              @up="library.moveInPlaylist(playlist.id, i, i - 1)"
              @down="library.moveInPlaylist(playlist.id, i, i + 1)"
            />
          </ul>
        </template>
      </template>
    </div>

    <!-- Add to playlist -->
    <div v-if="menuTrack" class="absolute inset-0 z-10 flex items-end justify-center bg-black/60 p-2" @click.self="menuTrack = null">
      <div class="max-w-sm w-full flex flex-col gap-1 rounded-xl bg-stone-800 p-3" role="dialog" :aria-label="t('components.pc.Player.addTo')">
        <p class="m-0 text-sm font-bold">
          {{ t('components.pc.Player.addTo') }}
        </p>
        <button v-for="p in library.playlists" :key="p.id" type="button" class="rounded-lg bg-white/10 px-3 py-2 text-left text-sm hover:bg-white/20" @click="addTo(p.id)">
          {{ p.name }}
        </button>
        <form v-if="creating" class="flex gap-1" @submit.prevent="createPlaylist">
          <input v-model="newName" maxlength="40" class="min-w-0 flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm" :placeholder="t('components.pc.Player.playlistName')" :aria-label="t('components.pc.Player.playlistName')">
          <button type="submit" class="rounded-lg bg-amber-500 px-3 text-sm text-stone-900 font-bold">
            {{ t('components.pc.Player.create') }}
          </button>
        </form>
        <button v-else-if="library.playlists.length < MAX_PLAYLISTS" type="button" class="rounded-lg bg-amber-500 px-3 py-2 text-left text-sm text-stone-900 font-bold" @click="creating = true">
          + {{ t('components.pc.Player.newPlaylist') }}
        </button>
        <button type="button" class="text-xs text-stone-400 underline" @click="menuTrack = null; creating = false">
          {{ t('components.pc.Player.cancel') }}
        </button>
      </div>
    </div>

    <p v-if="notice" class="absolute bottom-24 left-1/2 z-20 m-0 max-w-[90%] rounded-full bg-amber-500 px-3 py-1 text-xs text-stone-900 font-semibold -translate-x-1/2" role="status">
      {{ notice }}
    </p>

    <!-- Now playing -->
    <footer class="border-t border-white/10 bg-stone-900 px-3 py-2">
      <template v-if="player.current">
        <p class="m-0 truncate text-sm font-bold">
          {{ player.current.title }}
          <span class="text-stone-400 font-normal"> · {{ artistName(player.current.artist) }}</span>
        </p>
        <p class="m-0 truncate text-[11px] text-amber-400/90 italic" :title="ad">
          {{ ad }}
        </p>
      </template>
      <p v-else class="m-0 text-sm text-stone-400">
        {{ t('components.pc.Player.nothingPlaying') }}
      </p>
      <div class="mt-1 flex items-center justify-center gap-2">
        <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10" :class="player.shuffle ? 'text-amber-400' : 'text-stone-300'" :aria-label="t('components.pc.Player.shuffle')" :aria-pressed="player.shuffle" @click="player.setShuffle(!player.shuffle)">
          <span class="i-carbon:shuffle h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-40" :disabled="!player.active" :aria-label="t('components.pc.Player.previous')" @click="player.previousTrack()">
          <span class="i-carbon:skip-back-filled h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" class="h-11 w-11 flex items-center justify-center rounded-full bg-amber-500 text-stone-900 disabled:opacity-40" :disabled="!player.active" :aria-label="player.status === 'playing' ? t('components.pc.Player.pause') : t('components.pc.Player.play')" @click="player.toggle()">
          <span :class="player.status === 'playing' ? 'i-carbon:pause-filled' : 'i-carbon:play-filled-alt'" class="h-6 w-6" aria-hidden="true" />
        </button>
        <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-40" :disabled="!player.active" :aria-label="t('components.pc.Player.next')" @click="player.next()">
          <span class="i-carbon:skip-forward-filled h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-white/10" :class="player.repeat === 'one' ? 'text-amber-400' : 'text-stone-300'" :aria-label="player.repeat === 'one' ? t('components.pc.Player.repeatOne') : t('components.pc.Player.repeatAll')" @click="player.cycleRepeat()">
          <span :class="player.repeat === 'one' ? 'i-carbon:repeat-one' : 'i-carbon:repeat'" class="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" class="h-9 w-9 flex items-center justify-center rounded-full text-stone-300 hover:bg-white/10 disabled:opacity-40" :disabled="!player.active" :aria-label="t('components.pc.Player.stop')" @click="player.stop()">
          <span class="i-carbon:stop-filled-alt h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </footer>
  </div>
</template>
