<script setup lang="ts">
import type { MusicArt } from '~/data/musicArt'
import { getMusicArt } from '~/data/musicArt'
import { musicTracks } from '~/data/musicCatalog'
import { pcAssetImages } from '~/data/pc/images'
import { allShlagemons } from '~/data/shlagemons'
import { usePcFilesStore } from '~/stores/pcFiles'
import { monsterArt, resolvePlaylistCover } from '~/utils/playlistCover'

/**
 * Full window picker of a playlist picture. It only offers what the player has
 * met: the pictures of unlocked musics, captured Shlagémons, the wallpapers of
 * the computer and their own Paint drawings.
 */
defineProps<{
  /** Reference of the picture in use, if one was chosen. */
  current?: string
}>()
const emit = defineEmits<{
  pick: [ref: string | null]
  close: []
}>()

const { t } = useI18n()
const library = useMusicLibraryStore()
const dex = useShlagedexStore()
const files = usePcFilesStore()

interface Choice {
  ref: string
  name: string
  art: MusicArt
}
type Group = 'drawings' | 'characters' | 'places' | 'shlagemons' | 'wallpapers'

/** One choice per distinct picture of the unlocked musics. */
function fromTracks(wanted: (id: string) => boolean): Choice[] {
  const seen = new Map<string, Choice>()
  for (const track of musicTracks) {
    const art = getMusicArt(track.id)
    if (!art || !wanted(track.id) || !library.isUnlocked(track.id))
      continue
    const key = `${art.src}|${art.tint ?? 0}`
    if (!seen.has(key))
      seen.set(key, { ref: `track:${track.id}`, name: track.title, art })
  }
  return [
    ...seen.values(),
  ]
}

const monsterNames = new Map(allShlagemons.map(m => [m.id, m.name]))

const groups = computed<{ id: Group, items: Choice[] }[]>(() => [
  {
    id: 'drawings',
    items: Object.values(files.nodes)
      .filter(n => n.kind === 'image')
      .map(n => ({
        ref: `file:${n.id}`,
        name: n.name,
        art: resolvePlaylistCover(`file:${n.id}`)!,
      }))
      .filter(c => !!c.art),
  },
  {
    id: 'characters',
    items: fromTracks(id => id.startsWith('character/')),
  },
  {
    id: 'places',
    items: fromTracks(id => !id.startsWith('character/')),
  },
  {
    id: 'shlagemons',
    items: [
      ...new Set(dex.shlagemons.map(m => m.base.id)),
    ].map(id => ({
      ref: `mon:${id}`,
      name: t(monsterNames.get(id) ?? id),
      art: monsterArt(id),
    })),
  },
  {
    id: 'wallpapers',
    items: pcAssetImages.map(a => ({
      ref: `wall:${a.id}`,
      name: a.name.replace(/\.svg$/, ''),
      art: resolvePlaylistCover(`wall:${a.id}`)!,
    })),
  },
])

const filter = ref<Group | 'all'>('all')
/** Under "All", the empty groups are left out, except the drawings: they say how to get one. */
const shown = computed(() => groups.value.filter(g => filter.value === 'all'
  ? g.items.length || g.id === 'drawings'
  : g.id === filter.value))
const scroller = ref<HTMLElement | null>(null)

function show(id: Group | 'all') {
  filter.value = id
  scroller.value?.scrollTo?.({ top: 0 })
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.stopPropagation()
    emit('close')
  }
}
onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <div class="absolute inset-0 z-35 flex flex-col bg-[#0e100f] text-[#f3f6f4]" role="dialog" :aria-label="t('components.pc.player.CoverPicker.title')">
    <header class="flex items-center gap-2 px-3 pb-2 pt-3">
      <h2 class="m-0 min-w-0 flex-1 truncate text-base font-extrabold">
        {{ t('components.pc.player.CoverPicker.title') }}
      </h2>
      <button type="button" class="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-black/50 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#2be06a]" :aria-label="t('components.pc.Player.close')" @click="emit('close')">
        <span class="i-carbon:close h-5 w-5" aria-hidden="true" />
      </button>
    </header>

    <div class="flex flex-wrap gap-2 px-3 pb-2" role="group">
      <button
        v-for="id in (['all', 'drawings', 'characters', 'places', 'shlagemons', 'wallpapers'] as const)"
        :key="id"
        type="button"
        class="rounded-full px-3 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#2be06a]"
        :class="filter === id ? 'bg-[#f3f6f4] text-[#0e100f]' : 'bg-[#232724] text-[#f3f6f4] hover:bg-[#2d322f]'"
        :aria-pressed="filter === id"
        @click="show(id)"
      >
        {{ t(`components.pc.player.CoverPicker.groups.${id}`) }}
      </button>
    </div>

    <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
      <button type="button" class="mb-3 w-full flex items-center gap-3 rounded-lg p-2 text-left focus-visible:outline-2 focus-visible:outline-[#2be06a]" :class="current ? 'bg-[#181b19] hover:bg-[#232724]' : 'bg-[#232724] ring-2 ring-[#2be06a]'" :aria-pressed="!current" @click="emit('pick', null)">
        <span class="h-12 w-12 flex shrink-0 items-center justify-center rounded-md bg-[#2d322f] text-[#2be06a]">
          <span class="i-mdi:view-grid h-6 w-6" aria-hidden="true" />
        </span>
        <span class="min-w-0">
          <span class="block text-sm font-semibold">{{ t('components.pc.player.CoverPicker.auto') }}</span>
          <span class="block text-xs text-[#9aa39d]">{{ t('components.pc.player.CoverPicker.autoHint') }}</span>
        </span>
      </button>

      <section v-for="group in shown" :key="group.id" class="mb-3">
        <h3 class="m-0 pb-2 text-sm font-bold">
          {{ t(`components.pc.player.CoverPicker.groups.${group.id}`) }}
          <span class="text-[#9aa39d] font-semibold">{{ group.items.length }}</span>
        </h3>
        <p v-if="!group.items.length" class="m-0 rounded-xl bg-[#181b19] p-3 text-sm text-[#9aa39d]">
          {{ t(`components.pc.player.CoverPicker.empty.${group.id}`) }}
        </p>
        <ul v-else class="pictures m-0 list-none p-0">
          <li v-for="item in group.items" :key="item.ref">
            <button
              type="button"
              class="relative block w-full rounded-md focus-visible:outline-2 focus-visible:outline-white hover:brightness-115"
              :class="current === item.ref ? 'ring-3 ring-[#2be06a]' : ''"
              :title="item.name"
              :aria-label="item.name"
              :aria-pressed="current === item.ref"
              @click="emit('pick', item.ref)"
            >
              <PcPlayerCover :seed="item.ref" icon="i-mdi:image" :arts="[item.art]" />
              <span v-if="current === item.ref" class="absolute right-1 top-1 h-5 w-5 flex items-center justify-center rounded-full bg-[#2be06a] text-[#06140b]">
                <span class="i-carbon:checkmark h-4 w-4" aria-hidden="true" />
              </span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
.pictures {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(5.25rem, 1fr));
  gap: 0.5rem;
}
</style>
