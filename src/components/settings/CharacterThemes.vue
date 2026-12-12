<script setup lang="ts">
import type { Character } from '~/type/character'
import { getCharacterTrack, getCharacterTrackIds } from '~/data/music'

/**
 * Pre-listening list of the character themes (trainers, kings, bar regulars).
 * Lists every known character, so a missing theme is visible at a glance.
 */
const { t } = useI18n()
const audio = useAudioStore()

const characterModules = import.meta.glob('../../data/characters/*.ts', { eager: true }) as Record<string, Record<string, unknown>>

const names = new Map<string, string>()
for (const mod of Object.values(characterModules)) {
  for (const value of Object.values(mod)) {
    const c = value as Partial<Character>
    if (c && typeof c === 'object' && typeof c.id === 'string' && typeof c.name === 'string')
      names.set(c.id, c.name)
  }
}

function prettify(id: string) {
  return id.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
}

const entries = computed(() => {
  const ids = new Set<string>([
    ...names.keys(),
    ...getCharacterTrackIds(),
  ])
  return [...ids].sort().map(id => ({
    id,
    name: names.get(id) ?? prettify(id),
    track: getCharacterTrack(id),
  }))
})

const playing = ref<string | null>(null)
let previous: string | undefined

function currentSrc() {
  return (audio.currentMusic as unknown as { _src?: string } | null)?._src
}

function toggle(entry: { id: string, track?: string }) {
  if (!entry.track)
    return
  if (playing.value === entry.id) {
    stop()
    return
  }
  if (!playing.value)
    previous = currentSrc()
  audio.playMusic(entry.track)
  playing.value = entry.id
}

function stop() {
  if (!playing.value)
    return
  playing.value = null
  if (previous)
    audio.fadeToMusic(previous)
  else
    audio.stopMusic()
}

onBeforeUnmount(stop)
</script>

<template>
  <div class="flex flex-col gap-1">
    <p v-if="!audio.isMusicEnabled" class="px-3 text-xs text-amber-700 dark:text-amber-300" role="status">
      {{ t('components.settings.CharacterThemes.musicOff') }}
    </p>
    <ul class="flex flex-col gap-0.5" data-test="character-themes">
      <li
        v-for="e in entries"
        :key="e.id"
        class="flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm"
        :data-test="`character-theme-${e.id}`"
      >
        <span class="min-w-0 flex-1 truncate">{{ e.name }}</span>
        <span v-if="!e.track" class="text-xs text-amber-700 dark:text-amber-300">
          {{ t('components.settings.CharacterThemes.missing') }}
        </span>
        <button
          v-else
          type="button"
          class="flex items-center gap-1 rounded-lg bg-gray-100 px-2 py-1 text-xs dark:bg-white/10"
          :aria-pressed="playing === e.id"
          @click="toggle(e)"
        >
          <div :class="playing === e.id ? 'i-carbon-stop-filled' : 'i-carbon-play-filled'" />
          {{ playing === e.id ? t('components.settings.CharacterThemes.stop') : t('components.settings.CharacterThemes.play') }}
        </button>
      </li>
    </ul>
  </div>
</template>
