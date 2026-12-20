<script setup lang="ts">
import type { Stoppable } from '@vueuse/shared'
import { onClickOutside, useDark, useTimeoutFn, useToggle } from '@vueuse/core'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAudioStore } from '~/stores/audio'

const showSettings = ref(false)
const showAudio = ref(false)
const { open: showCroa } = useCroaModal()
const resistance = useResistanceStore()
const croa = useSpaceCroaStore()
croa.releaseHolders()
const croaState = computed(() => croa.enabled ? 'on' : 'off')
const showDeveloper = ref(false)
const showDevButton = import.meta.env.VITE_DEV_TOOLS === 'true'
const isDark = useDark()
const toggleDark = useToggle(isDark)
const layout = useLayoutStore()
const clickTimer = ref<Stoppable<[]> | null>(null)
const audio = useAudioStore()
const anomaly = useAnomalyStore()
const { t } = useI18n()

const headerId = 'main-header'

// Sur petit écran, les actions secondaires (thème, son, développeur) passent dans un menu « ⋯ »
const showMore = ref(false)
const moreRef = ref<HTMLElement | null>(null)
onClickOutside(moreRef, () => (showMore.value = false))

function onClick() {
  if (clickTimer.value)
    clickTimer.value.stop()
  clickTimer.value = useTimeoutFn(() => {
    showAudio.value = true
  }, 200)
}
function onDoubleClick() {
  if (clickTimer.value)
    clickTimer.value.stop()
  audio.isMusicEnabled = !audio.isMusicEnabled
}
function onContextMenu(event: Event) {
  event.preventDefault()
  onDoubleClick()
}
const audioIconClass = computed(() =>
  audio.isMusicEnabled
    ? 'i-carbon-volume-up text-green-500 dark:text-green-400 transition-colors duration-150'
    : 'i-carbon-volume-mute text-red-400 dark:text-red-400 animate-shake-x transition-colors duration-150',
)
const headerClass = [
  'flex items-center justify-between',
  'bg-gray-50/80 dark:bg-gray-900/90',
  'h-9 min-h-9 gap-2 px-2 sm:h-11 sm:gap-4 sm:px-3',
  'border-b border-gray-200/70 dark:border-gray-800',
  'backdrop-blur',
  'transition-colors',
  'select-none',
  'z-50',
  'relative',
]

const pwaEnv = usePwaEnvironmentStore()
</script>

<template>
  <header
    :id="headerId"
    :class="headerClass"
    role="banner"
    :tabindex="-1"
    :aria-label="t('components.layout.Header.ariaLabel')"
  >
    <!-- Logo : pastille carrée sur mobile, mot-symbole dès `sm` -->
    <img
      src="/favicon.png"
      :alt="t('components.layout.Header.logoAlt')"
      class="hidden h-6 w-6 shrink-0 select-none min-[400px]:block sm:hidden"
      draggable="false"
    >
    <img
      src="/logo.webp"
      :alt="t('components.layout.Header.logoAlt')"
      class="hidden h-7 w-auto shrink-0 select-none sm:block"
      draggable="false"
    >

    <!-- Argent, niveau moyen, bonus et balles : lisibles d'un coup d'œil -->
    <PanelPlayerInfos v-if="layout.showInfos" compact />
    <div v-else class="flex-1" />

    <span
      v-if="anomaly.active"
      class="text-2xs hidden shrink-0 border border-fuchsia-500 rounded-full px-2 text-fuchsia-500 font-bold tracking-wider uppercase sm:inline"
    >
      {{ t('components.layout.Header.anomaly') }}
    </span>

    <nav class="flex shrink-0 items-center gap-0.5" :aria-label="t('components.layout.Header.actionsLabel')">
      <!-- Actions secondaires : en ligne dès `sm`, dans le menu « ⋯ » en dessous -->
      <span class="hidden sm:contents">
        <UiButton
          v-tooltip.bottom="t('components.ThemeToggle.toggle')"
          type="icon"
          :aria-label="t('components.ThemeToggle.toggle')"
          :aria-pressed="isDark"
          size="xs"
          @click="toggleDark()"
        >
          <div :class="isDark ? 'i-carbon-moon text-indigo-300' : 'i-carbon-sun text-yellow-500'" />
        </UiButton>
      </span>

      <span class="hidden sm:contents">
        <UiButton
          v-tooltip.bottom="t('components.layout.Header.audio')"
          type="icon"
          :aria-label="t('components.layout.Header.audio')"
          :tabindex="0"
          size="xs"
          @click.stop="onClick"
          @dblclick.stop="onDoubleClick"
          @contextmenu.stop.prevent="onContextMenu"
        >
          <div :class="audioIconClass" aria-live="polite" />
        </UiButton>
      </span>
      <AudioSettingsModal v-model="showAudio" />

      <!-- Croa de l'espace : réglages de la capture automatique, une fois débloqué -->
      <UiButton
        v-if="resistance.croaUnlocked"
        v-tooltip.bottom="t('components.layout.Header.croa')"
        type="icon"
        :aria-label="t('components.layout.Header.croa')"
        size="xs"
        class="relative"
        @click="showCroa = true"
      >
        <div class="i-game-icons:galaxy" :class="croaState === 'off' ? 'text-gray-400' : 'text-violet-500 dark:text-violet-400'" />
        <span
          class="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full"
          :class="croaState === 'on' ? 'bg-emerald-500' : 'bg-gray-400'"
          aria-hidden="true"
        />
      </UiButton>
      <CroaSettingsModal v-if="resistance.croaUnlocked" v-model="showCroa" />

      <!-- Les paramètres restent en haut, sur mobile aussi (la cloche des notifications est dans la barre du bas). -->
      <UiButton
        v-tooltip.bottom="t('components.layout.Header.settings')"
        type="icon"
        :aria-label="t('components.layout.Header.settings')"
        :tabindex="0"
        size="xs"
        @click="showSettings = true"
      >
        <div class="i-carbon-settings" />
      </UiButton>
      <SettingsSettingsModal v-model="showSettings" />

      <span class="hidden sm:contents">
        <UiButton
          v-if="showDevButton"
          v-tooltip.bottom="t('components.layout.Header.developer')"
          type="icon"
          :aria-label="t('components.layout.Header.developer')"
          :tabindex="0"
          size="xs"
          @click="showDeveloper = true"
        >
          <div class="i-carbon-debug" />
        </UiButton>
      </span>
      <DeveloperSettingsModal v-if="showDevButton" v-model="showDeveloper" />

      <!-- Menu « ⋯ » (mobile) -->
      <div ref="moreRef" class="relative sm:hidden">
        <UiButton
          type="icon"
          size="xs"
          :aria-label="t('components.layout.Header.more')"
          :aria-expanded="showMore"
          aria-haspopup="true"
          @click="showMore = !showMore"
        >
          <div class="i-carbon-overflow-menu-horizontal" />
        </UiButton>
        <div
          v-if="showMore"
          class="absolute right-0 top-full z-50 mt-1 flex gap-1 border border-gray-200 rounded-lg bg-white p-1 shadow-lg dark:border-gray-700 dark:bg-gray-900"
        >
          <UiButton
            type="icon"
            size="sm"
            :aria-label="t('components.ThemeToggle.toggle')"
            :aria-pressed="isDark"
            @click="toggleDark()"
          >
            <div :class="isDark ? 'i-carbon-moon text-indigo-300' : 'i-carbon-sun text-yellow-500'" />
          </UiButton>
          <UiButton
            type="icon"
            size="sm"
            :aria-label="t('components.layout.Header.audio')"
            @click.stop="showMore = false; showAudio = true"
          >
            <div :class="audioIconClass" />
          </UiButton>
          <UiButton
            v-if="showDevButton"
            type="icon"
            size="sm"
            :aria-label="t('components.layout.Header.developer')"
            @click="showMore = false; showDeveloper = true"
          >
            <div class="i-carbon-debug" />
          </UiButton>
        </div>
      </div>

      <!-- Le plein écran n'a d'intérêt que sur grand écran : on libère la place sur mobile -->
      <span v-if="!pwaEnv.isTwa" class="hidden sm:contents">
        <UiFullscreenToggle />
      </span>
    </nav>
  </header>
</template>

<style scoped>
@keyframes shake-x {
  10%,
  90% {
    transform: translateX(-1px);
  }
  20%,
  80% {
    transform: translateX(2px);
  }
  30%,
  50%,
  70% {
    transform: translateX(-4px);
  }
  40%,
  60% {
    transform: translateX(4px);
  }
}
.animate-shake-x {
  animation: shake-x 0.15s linear;
}
</style>
