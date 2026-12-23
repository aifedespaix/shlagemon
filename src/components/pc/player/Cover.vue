<script setup lang="ts">
import type { MusicArt } from '~/data/musicArt'

/**
 * Cover of a music, an artist, an album or a playlist: the illustration of its
 * musics (a mosaic of four when there are enough), or a colour and an icon when
 * there is none. Without a `size` it takes the width it is given.
 */
const props = withDefaults(defineProps<{
  seed: string
  icon: string
  arts?: readonly MusicArt[]
  size?: number
  round?: boolean
  /** Nothing in it is unlocked yet: the picture is greyed out. */
  muted?: boolean
  /** Icon laid over the picture (the music that is playing). */
  badge?: string
}>(), {
  arts: () => [],
  size: undefined,
  round: false,
  muted: false,
  badge: undefined,
})

const hue = computed(() => {
  let h = 0
  for (const ch of props.seed)
    h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
})

const tiles = computed(() => props.arts.length >= 4
  ? props.arts.slice(0, 4)
  : props.arts.slice(0, 1))

function filterOf(art: MusicArt) {
  const filters = []
  if (art.tint)
    filters.push(`hue-rotate(${art.tint}deg)`)
  if (props.muted)
    filters.push('grayscale(1) brightness(0.7)')
  return filters.join(' ') || undefined
}

function background(h: number) {
  return props.muted
    ? '#232724'
    : `linear-gradient(160deg, hsl(${h} 45% 42%), hsl(${h} 40% 18%))`
}
</script>

<template>
  <span
    class="relative flex shrink-0 items-center justify-center overflow-hidden text-white/80"
    :class="[round ? 'rounded-full' : 'rounded-md', size ? '' : 'aspect-square w-full']"
    :style="{ width: size ? `${size}px` : undefined, height: size ? `${size}px` : undefined, background: background(tiles[0]?.hue ?? hue) }"
    aria-hidden="true"
  >
    <span v-if="tiles.length" class="absolute inset-0 grid" :class="tiles.length === 4 ? 'grid-cols-2 grid-rows-2' : 'grid-cols-1 grid-rows-1'">
      <span v-for="(art, i) in tiles" :key="i" class="relative min-h-0 min-w-0 overflow-hidden" :style="{ background: background(art.hue) }">
        <img
          :src="art.src"
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
          class="absolute inset-0 h-full w-full"
          :class="{
            'object-cover object-top': art.fit === 'portrait',
            'object-contain p-[8%] box-border': art.fit === 'icon',
            'object-cover scale-115': art.fit === 'scene',
            'object-cover [image-rendering:pixelated]': art.fit === 'pixel',
          }"
          :style="{ filter: filterOf(art) }"
        >
      </span>
    </span>
    <span v-else :class="icon" class="h-1/2 w-1/2" />
    <span v-if="badge" class="absolute inset-0 flex items-center justify-center bg-black/45 text-[#2be06a]">
      <span :class="badge" class="h-2/5 w-2/5" />
    </span>
  </span>
</template>
