<script setup lang="ts">
import type { MusicTrack } from '~/data/musicCatalog'
import { getMusicArts } from '~/data/musicArt'

/**
 * One music of the Splotireichy player. The whole row plays it; on a pointer
 * device the number gives way to a play button when hovered. A locked music
 * stays visible, greyed out, with a short line saying how to get it.
 */
defineProps<{
  track: MusicTrack
  index?: number
  unlocked: boolean
  /** It is the music of the player right now and it is playing. */
  playing: boolean
  /** It is the music of the player (playing or paused). */
  current: boolean
  /** Second line: the artist, or the album. */
  subtitle?: string
  /** Why it is locked. */
  hint?: string
  /** Small text on the right (the time, in the history). */
  extra?: string
}>()

defineEmits<{
  play: []
  add: []
  more: []
}>()

const { t } = useI18n()
</script>

<template>
  <li
    class="group flex items-center gap-1 rounded-md px-1 transition-colors"
    :class="[unlocked ? 'cursor-pointer hover:bg-white/10' : '', current ? 'bg-white/5' : '']"
    @click="unlocked && $emit('play')"
  >
    <button
      type="button"
      class="h-10 w-9 flex shrink-0 items-center justify-center rounded text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-[#2be06a]"
      :class="current ? 'text-[#2be06a]' : 'text-[#9aa39d]'"
      :disabled="!unlocked"
      :aria-label="unlocked ? (playing ? t('components.pc.Player.pause') : t('components.pc.Player.play')) : t('components.pc.Player.locked')"
      @click.stop="$emit('play')"
    >
      <span v-if="!unlocked" class="i-carbon:locked h-4 w-4" aria-hidden="true" />
      <template v-else>
        <span v-if="playing" class="i-carbon:pause-filled h-4 w-4 group-focus-within:hidden group-hover:hidden" aria-hidden="true" />
        <span v-else-if="current" class="i-carbon:play-filled-alt h-4 w-4 group-focus-within:hidden group-hover:hidden" aria-hidden="true" />
        <span v-else class="group-focus-within:hidden group-hover:hidden">{{ index ?? '' }}</span>
        <span :class="playing ? 'i-carbon:pause-filled' : 'i-carbon:play-filled-alt'" class="hidden h-4 w-4 text-white group-focus-within:block group-hover:block" aria-hidden="true" />
      </template>
    </button>

    <PcPlayerCover :seed="track.album" :icon="unlocked ? 'i-mdi:music' : 'i-mdi:help'" :arts="unlocked ? getMusicArts([track.id]) : []" :size="40" class="mr-1.5" :class="unlocked ? '' : 'opacity-40'" />

    <span class="min-h-12 min-w-0 flex flex-1 flex-col justify-center py-1">
      <span class="truncate text-sm" :class="unlocked ? (current ? 'font-semibold text-[#2be06a]' : 'font-semibold text-[#f3f6f4]') : 'text-[#6b736d]'">
        {{ unlocked ? track.title : t('components.pc.Player.lockedTitle') }}
      </span>
      <span v-if="!unlocked && hint" class="truncate text-xs text-[#6b736d]">{{ hint }}</span>
      <span v-else-if="subtitle" class="truncate text-xs text-[#9aa39d]">{{ subtitle }}</span>
    </span>

    <span v-if="extra" class="shrink-0 text-xs text-[#9aa39d] tabular-nums">{{ extra }}</span>

    <template v-if="unlocked">
      <button
        v-tooltip="t('components.pc.Player.addTo')"
        type="button"
        class="h-9 w-9 flex shrink-0 items-center justify-center rounded-full text-[#9aa39d] hover:text-white focus-visible:outline-2 focus-visible:outline-[#2be06a]"
        :aria-label="t('components.pc.Player.addTo')"
        @click.stop="$emit('add')"
      >
        <span class="i-carbon:add-alt h-5 w-5" aria-hidden="true" />
      </button>
      <button
        v-tooltip="t('components.pc.Player.more')"
        type="button"
        class="h-9 w-8 flex shrink-0 items-center justify-center rounded-full text-[#9aa39d] hover:text-white focus-visible:outline-2 focus-visible:outline-[#2be06a]"
        :aria-label="t('components.pc.Player.more')"
        @click.stop="$emit('more')"
      >
        <span class="i-carbon:overflow-menu-horizontal h-5 w-5" aria-hidden="true" />
      </button>
    </template>
  </li>
</template>
