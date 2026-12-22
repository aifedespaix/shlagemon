<script setup lang="ts">
/**
 * Sound manager of the cybercafé PC: the speaker of the taskbar opens a small
 * mixer (music and sound effects, the same settings as the game), and a balloon
 * warns when Splotireichy is launched with the music too low to be heard.
 */
const props = defineProps<{
  /** Whether the Splotireichy window is open. */
  playerOpen: boolean
}>()

/** Under this music volume, Splotireichy is as good as silent. */
const LOW_VOLUME = 0.1
/** Volume set by « Monter le son ». */
const COMFORT_VOLUME = 0.5

const { t } = useI18n()
const audio = useAudioStore()
const sfx = usePcSfx()

const open = ref(false)
/** The « à la carte » choice of effects, in the game's sound modal. */
const showMixer = ref(false)

function chooseSounds() {
  open.value = false
  showMixer.value = true
  sfx.play('pcClick')
}
const root = ref<HTMLElement | null>(null)
onClickOutside(root, () => {
  open.value = false
})

const musicLow = computed(() => !audio.isMusicEnabled || audio.musicVolume <= LOW_VOLUME)
const muted = computed(() => (!audio.isMusicEnabled || !audio.musicVolume) && (!audio.isSfxEnabled || !audio.sfxVolume))

/** The balloon shows only for a launch made with the music low. */
const warning = ref(false)
watch(() => props.playerOpen, (launched) => {
  warning.value = launched && musicLow.value
}, { immediate: true })
watch(musicLow, (low) => {
  if (!low)
    warning.value = false
})

const channels = computed(() => [
  {
    id: 'music' as const,
    icon: 'i-carbon:music',
    enabled: audio.isMusicEnabled,
    volume: audio.musicVolume,
  },
  {
    id: 'sfx' as const,
    icon: 'i-carbon:game-wireless',
    enabled: audio.isSfxEnabled,
    volume: audio.sfxVolume,
  },
])
type Channel = 'music' | 'sfx'

function setVolume(channel: Channel, percent: number) {
  // Moving a muted slider turns its channel back on, as on a real computer.
  if (channel === 'music') {
    audio.musicVolume = percent / 100
    audio.isMusicEnabled = true
  }
  else {
    audio.sfxVolume = percent / 100
    audio.isSfxEnabled = true
  }
}

function toggleChannel(channel: Channel) {
  if (channel === 'music')
    audio.isMusicEnabled = !audio.isMusicEnabled
  else
    audio.isSfxEnabled = !audio.isSfxEnabled
  sfx.play('pcClick')
}

/** Short sample so the player hears the new effects level. */
function preview(channel: Channel) {
  if (channel === 'sfx')
    audio.playTypingSfx(null)
}

function toggleMixer() {
  open.value = !open.value
  warning.value = false
  sfx.play('pcClick')
}

function raise() {
  audio.isMusicEnabled = true
  if (audio.musicVolume <= LOW_VOLUME)
    audio.musicVolume = COMFORT_VOLUME
  sfx.play('pcClick')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && (open.value || warning.value)) {
    open.value = false
    warning.value = false
    event.stopPropagation()
  }
}
</script>

<template>
  <div ref="root" @keydown="onKeydown">
    <button
      v-tooltip="t('components.pc.SoundControl.title')"
      type="button"
      class="h-9 w-9 flex items-center justify-center rounded-md hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
      :class="open ? 'bg-white/20' : ''"
      :aria-label="t('components.pc.SoundControl.title')"
      :aria-expanded="open"
      aria-haspopup="dialog"
      @click="toggleMixer"
    >
      <span
        class="h-4 w-4"
        :class="[muted ? 'i-carbon:volume-mute' : 'i-carbon:volume-up', musicLow ? 'text-amber-400' : '']"
        aria-hidden="true"
      />
    </button>

    <!-- Mixer -->
    <div
      v-if="open"
      class="absolute bottom-12 right-1 max-w-[calc(100%-0.5rem)] w-72 overflow-hidden border border-gray-300 rounded-lg bg-white text-gray-900 shadow-2xl dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
      role="dialog"
      :aria-label="t('components.pc.SoundControl.title')"
    >
      <div class="flex items-center gap-2 from-blue-700 to-sky-500 bg-gradient-to-r py-1 pl-3 pr-1 text-white">
        <span class="i-carbon:volume-up h-4 w-4" aria-hidden="true" />
        <span class="flex-1 text-sm font-bold">{{ t('components.pc.SoundControl.title') }}</span>
        <button
          type="button"
          class="h-7 w-7 flex items-center justify-center rounded hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
          :aria-label="t('components.pc.Window.close')"
          @click="open = false"
        >
          <span class="i-carbon:close h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div class="flex flex-col gap-2 p-2">
        <div v-for="channel in channels" :key="channel.id">
          <p class="m-0 flex justify-between px-1 text-xs font-bold">
            <span>{{ t(`components.pc.SoundControl.${channel.id}`) }}</span>
            <span class="tabular-nums">{{ channel.enabled ? `${Math.round(channel.volume * 100)} %` : t('components.pc.SoundControl.off') }}</span>
          </p>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="h-9 w-9 flex shrink-0 items-center justify-center rounded-md hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-700"
              :class="channel.enabled ? '' : 'text-red-600'"
              :aria-label="t(`components.pc.SoundControl.mute.${channel.id}`)"
              :aria-pressed="!channel.enabled"
              @click="toggleChannel(channel.id)"
            >
              <span class="h-5 w-5" :class="channel.enabled ? channel.icon : 'i-carbon:volume-mute'" aria-hidden="true" />
            </button>
            <UiRange
              :model-value="Math.round(channel.volume * 100)"
              :min="0"
              :max="100"
              :step="5"
              accent="#2563eb"
              class="min-w-0 flex-1"
              :class="channel.enabled ? '' : 'opacity-40'"
              :format="v => `${v} %`"
              :aria-label="t(`components.pc.SoundControl.volume.${channel.id}`)"
              @update:model-value="v => setVolume(channel.id, v)"
              @change="preview(channel.id)"
            />
          </div>
        </div>
        <button
          type="button"
          class="h-9 flex items-center justify-center gap-2 border border-gray-300 rounded-md text-xs font-bold dark:border-gray-600 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-700"
          @click="chooseSounds"
        >
          <span class="i-carbon:settings h-4 w-4" aria-hidden="true" />
          {{ t('components.pc.SoundControl.choose') }}
        </button>
      </div>
    </div>

    <AudioSettingsModal v-if="showMixer" v-model="showMixer" advanced />

    <!-- Warning balloon -->
    <div
      v-if="warning && !open"
      class="absolute bottom-12 right-1 max-w-[calc(100%-0.5rem)] w-64 border border-amber-400 rounded-lg bg-amber-50 p-2 text-gray-900 shadow-2xl"
      role="alert"
    >
      <div class="flex items-start gap-2">
        <span class="i-carbon:warning-alt-filled mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <p class="m-0 text-sm font-bold">
            {{ t('components.pc.SoundControl.warning.title') }}
          </p>
          <p class="m-0 text-xs text-gray-700">
            {{ t(`components.pc.SoundControl.warning.${audio.isMusicEnabled ? 'low' : 'muted'}`) }}
          </p>
        </div>
        <button
          type="button"
          class="h-7 w-7 flex shrink-0 items-center justify-center rounded text-gray-600 hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-blue-500"
          :aria-label="t('components.pc.Window.close')"
          @click="warning = false"
        >
          <span class="i-carbon:close h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div class="mt-2 flex justify-end gap-2">
        <button
          type="button"
          class="h-9 border border-gray-300 rounded-md bg-white px-3 text-xs font-bold hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-blue-500"
          @click="toggleMixer"
        >
          {{ t('components.pc.SoundControl.warning.settings') }}
        </button>
        <button
          type="button"
          class="h-9 rounded-md bg-blue-600 px-3 text-xs text-white font-bold hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-blue-900"
          @click="raise"
        >
          {{ t('components.pc.SoundControl.warning.raise') }}
        </button>
      </div>
    </div>
  </div>
</template>
