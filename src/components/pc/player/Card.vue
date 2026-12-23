<script setup lang="ts">
import type { MusicArt } from '~/data/musicArt'

/** Tile of the player's grids and rows: a square cover and up to two lines. */
defineProps<{
  seed: string
  icon: string
  arts?: readonly MusicArt[]
  title: string
  subtitle?: string
  /** Small last line: how much is unlocked. */
  meta?: string
  round?: boolean
  muted?: boolean
  badge?: string
  /** The music of the player: the title turns green. */
  current?: boolean
}>()
</script>

<template>
  <button type="button" class="h-full w-full flex flex-col gap-1 rounded-lg bg-[#181b19] p-2 hover:bg-[#232724] focus-visible:outline-2 focus-visible:outline-[#2be06a]" :class="round ? 'items-center text-center' : 'text-left'">
    <PcPlayerCover :seed="seed" :icon="icon" :arts="arts" :round="round" :muted="muted" :badge="badge" />
    <span class="line-clamp-3 mt-1 w-full break-words text-sm font-semibold leading-tight" :class="current ? 'text-[#2be06a]' : 'text-[#f3f6f4]'">{{ title }}</span>
    <span v-if="subtitle" class="line-clamp-2 w-full text-xs text-[#9aa39d] leading-tight">{{ subtitle }}</span>
    <span v-if="meta" class="w-full text-xs text-[#9aa39d] leading-tight">{{ meta }}</span>
  </button>
</template>
