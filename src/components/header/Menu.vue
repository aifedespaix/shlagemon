<script setup lang="ts">
import { useFullscreen } from '@vueuse/core'
import { themeHint } from '~/composables/dark'
import { useAudioStore } from '~/stores/audio'
import { localizedPath } from '~/utils/localized-path'

/**
 * Menu « ⋯ » de la barre du haut : sons, thème, paramètres, plein écran et
 * retour au menu principal.
 */
const props = defineProps<{
  /** Le plein écran a son propre bouton (grand écran) : on ne le répète pas. */
  hideFullscreen?: boolean
}>()

const audio = useAudioStore()
const arena = useArenaStore()
const panel = useMainPanelStore()
const pwaEnv = usePwaEnvironmentStore()
const isDark = useDark()
const toggleDark = useToggle(isDark)
const { t, locale } = useI18n()

const show = ref(false)
const showAudio = ref(false)
const showSettings = ref(false)
const showDeveloper = ref(false)
const showDevButton = import.meta.env.VITE_DEV_TOOLS === 'true'

const target = shallowRef<HTMLElement | null>(null)
onMounted(() => (target.value = document.getElementById('game')))
const { isFullscreen, isSupported, toggle: toggleFullscreen } = useFullscreen(target)

/** Quitter couperait le combat de dresseur ou d'arène en cours. */
const busy = computed(() => arena.inBattle || panel.current === 'trainerBattle')

function open(next: 'audio' | 'settings' | 'developer') {
  show.value = false
  if (next === 'audio')
    showAudio.value = true
  else if (next === 'settings')
    showSettings.value = true
  else
    showDeveloper.value = true
}

function fullscreen() {
  show.value = false
  void toggleFullscreen()
}

/** Rechargement complet : aucun combat ni minuteur du jeu ne reste derrière. */
function goHome() {
  window.location.assign(localizedPath('home', locale.value))
}

const rowClass = 'min-h-12 w-full flex cursor-pointer items-center gap-3 rounded-xl bg-black/5 px-3 text-left text-sm font-semibold outline-none transition active:scale-98 hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-brand-500 dark:bg-white/7 dark:hover:bg-white/12'
const HINT_CLASS = 'ring-2 ring-brand-500 animate-pulse motion-reduce:animate-none'
</script>

<template>
  <UiButton
    v-tooltip.bottom="t('components.header.Menu.title')"
    type="icon"
    size="xs"
    class="shrink-0 max-md:h-10 max-md:w-10"
    :class="themeHint && !show && HINT_CLASS"
    :aria-label="t('components.header.Menu.title')"
    aria-haspopup="dialog"
    data-test="header-menu"
    @click="show = true"
  >
    <div class="i-carbon-overflow-menu-horizontal" />
  </UiButton>

  <UiModal v-model="show" size="sm" :title="t('components.header.Menu.title')">
    <div class="flex flex-col gap-2">
      <button type="button" :class="rowClass" @click="open('audio')">
        <span
          :class="audio.isMusicEnabled ? 'i-carbon-volume-up text-green-500' : 'i-carbon-volume-mute text-red-400'"
          class="text-xl"
          aria-hidden="true"
        />
        {{ t('components.header.Menu.audio') }}
      </button>
      <button type="button" :class="[rowClass, themeHint && HINT_CLASS]" :aria-pressed="isDark" @click="toggleDark()">
        <span :class="isDark ? 'i-carbon-moon text-indigo-300' : 'i-carbon-sun text-yellow-500'" class="text-xl" aria-hidden="true" />
        {{ t('components.header.Menu.theme') }}
        <span class="ml-auto text-xs font-medium op-60">{{ t(`components.header.Menu.${isDark ? 'dark' : 'light'}`) }}</span>
      </button>
      <button type="button" :class="rowClass" data-test="header-menu-settings" @click="open('settings')">
        <span class="i-carbon-settings text-xl" aria-hidden="true" />
        {{ t('components.header.Menu.settings') }}
      </button>
      <button v-if="!props.hideFullscreen && isSupported && !pwaEnv.isTwa" type="button" :class="rowClass" @click="fullscreen">
        <span :class="isFullscreen ? 'i-carbon-minimize' : 'i-carbon-maximize'" class="text-xl" aria-hidden="true" />
        {{ t(`components.header.Menu.${isFullscreen ? 'exitFullscreen' : 'fullscreen'}`) }}
      </button>
      <button v-if="showDevButton" type="button" :class="rowClass" @click="open('developer')">
        <span class="i-carbon-debug text-xl" aria-hidden="true" />
        {{ t('components.header.Menu.developer') }}
      </button>
      <button
        type="button"
        :class="[rowClass, busy && 'cursor-not-allowed op-50']"
        :disabled="busy"
        data-test="header-menu-home"
        @click="goHome"
      >
        <span class="i-carbon-home text-xl" aria-hidden="true" />
        {{ t('components.header.Menu.home') }}
        <span class="ml-auto text-right text-xs font-medium op-60">{{ t(`components.header.Menu.${busy ? 'homeBusy' : 'saved'}`) }}</span>
      </button>
    </div>
  </UiModal>

  <AudioSettingsModal v-model="showAudio" />
  <SettingsSettingsModal v-model="showSettings" />
  <DeveloperSettingsModal v-if="showDevButton" v-model="showDeveloper" />
</template>
