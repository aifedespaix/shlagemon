<script setup lang="ts">
import { isDark, setTheme } from '~/composables/dark'

/**
 * Interrupteur du labo : allume ou tamise la lumière, donc bascule le thème en direct.
 */
const { t } = useI18n()
const audio = useAudioStore()

const options = [
  { dark: false, icon: 'i-carbon-sun', key: 'bright' },
  { dark: true, icon: 'i-carbon-moon', key: 'dim' },
]

function pick(dark: boolean) {
  if (dark !== isDark.value)
    audio.playSfx('confirm')
  setTheme(dark)
}
</script>

<template>
  <div
    class="grid grid-cols-2 mt-2 gap-1 rounded-xl bg-black/10 p-1 dark:bg-black/30"
    role="radiogroup"
    :aria-label="t('components.dialog.LightSwitch.label')"
  >
    <button
      v-for="o in options"
      :key="o.key"
      type="button"
      role="radio"
      :aria-checked="isDark === o.dark"
      class="min-h-14 flex flex-col items-center justify-center gap-1 rounded-lg px-1 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500"
      :class="isDark === o.dark
        ? 'bg-brand text-brand-on'
        : 'hover:bg-black/10 dark:hover:bg-white/10'"
      @click="pick(o.dark)"
    >
      <span class="text-xl" :class="o.icon" aria-hidden="true" />
      {{ t(`components.dialog.LightSwitch.${o.key}`) }}
    </button>
  </div>
</template>
