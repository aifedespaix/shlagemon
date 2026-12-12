<script setup lang="ts">
import type { MusicTrack } from '~/data/musicCatalog'

/** One music of the Splotireichy player: play it, or see that it is locked. */
defineProps<{
  track: MusicTrack
  unlocked: boolean
  playing: boolean
  /** It is the music of the player right now (playing or paused). */
  current: boolean
  showAlbum?: boolean
  albumLabel?: string
  /** Small text on the right (the time, in the history). */
  extra?: string
  removable?: boolean
}>()

defineEmits<{
  play: []
  add: []
  remove: []
  up: []
  down: []
}>()

const { t } = useI18n()
</script>

<template>
  <li class="flex items-center gap-1 rounded-lg px-1 hover:bg-white/5" :class="current ? 'bg-amber-500/15' : ''">
    <button
      type="button"
      class="min-h-11 min-w-0 flex flex-1 items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-amber-400"
      :disabled="!unlocked"
      :aria-label="unlocked ? (playing ? t('components.pc.Player.pause') : t('components.pc.Player.play')) : t('components.pc.Player.locked')"
      @click="$emit('play')"
    >
      <span class="h-8 w-8 flex shrink-0 items-center justify-center rounded-full" :class="unlocked ? 'bg-white/10 text-amber-400' : 'bg-white/5 text-stone-500'">
        <span v-if="!unlocked" class="i-carbon:locked h-4 w-4" aria-hidden="true" />
        <span v-else-if="playing" class="i-carbon:pause-filled h-4 w-4" aria-hidden="true" />
        <span v-else class="i-carbon:play-filled-alt h-4 w-4" aria-hidden="true" />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block truncate text-sm" :class="unlocked ? 'font-semibold' : 'text-stone-500'">{{ unlocked ? track.title : t('components.pc.Player.lockedTitle') }}</span>
        <span v-if="showAlbum" class="block truncate text-xs text-stone-500">{{ albumLabel }}</span>
      </span>
      <span v-if="extra" class="shrink-0 text-xs text-stone-400 tabular-nums">{{ extra }}</span>
    </button>
    <template v-if="removable">
      <button type="button" class="h-9 w-8 text-stone-300" :aria-label="t('components.pc.Player.moveUp')" @click="$emit('up')">
        <span class="i-carbon:chevron-up" aria-hidden="true" />
      </button>
      <button type="button" class="h-9 w-8 text-stone-300" :aria-label="t('components.pc.Player.moveDown')" @click="$emit('down')">
        <span class="i-carbon:chevron-down" aria-hidden="true" />
      </button>
      <button type="button" class="h-9 w-8 text-red-400" :aria-label="t('components.pc.Player.remove')" @click="$emit('remove')">
        <span class="i-carbon:close" aria-hidden="true" />
      </button>
    </template>
    <button v-else-if="unlocked" type="button" class="h-9 w-9 text-stone-300 hover:text-amber-400" :aria-label="t('components.pc.Player.addTo')" @click="$emit('add')">
      <span class="i-carbon:add" aria-hidden="true" />
    </button>
  </li>
</template>
