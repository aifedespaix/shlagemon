<script setup lang="ts">
import { matchingPreset } from '~/data/soundCategories'
import SettingsGroup from './SettingsGroup.vue'
import SettingsSounds from './SettingsSounds.vue'
import SettingsVolume from './SettingsVolume.vue'

const props = defineProps<{ advanced?: boolean }>()

const { t } = useI18n()
const audio = useAudioStore()

const choosing = ref(props.advanced)
const chooser = ref<HTMLButtonElement>()
const profile = computed(() => matchingPreset(audio.mutedCategories))

async function closeChoice() {
  choosing.value = false
  await nextTick()
  chooser.value?.focus()
}

/** Short sample so the player hears the new effects level. */
function previewSfx() {
  audio.playTypingSfx(null)
}
</script>

<template>
  <SettingsSounds v-if="choosing" @back="closeChoice" />
  <div v-else class="flex flex-col gap-5">
    <SettingsGroup :title="t('components.settings.AudioSection.music')">
      <SettingsVolume
        v-model:enabled="audio.isMusicEnabled"
        v-model:volume="audio.musicVolume"
        :label="t('components.settings.AudioSection.musicLabel')"
        :description="t('components.settings.AudioSection.musicDescription')"
        :slider-label="t('components.settings.AudioSection.musicVolume')"
      />
    </SettingsGroup>
    <p
      v-if="!audio.isMusicEnabled"
      class="px-3 text-xs text-amber-700 -mt-2 dark:text-amber-300"
      role="status"
    >
      {{ t('components.settings.AudioSection.musicOffHint') }}
    </p>
    <SettingsGroup :title="t('components.settings.AudioSection.sfx')">
      <SettingsVolume
        v-model:enabled="audio.isSfxEnabled"
        v-model:volume="audio.sfxVolume"
        :label="t('components.settings.AudioSection.sfxLabel')"
        :description="t('components.settings.AudioSection.sfxDescription')"
        :slider-label="t('components.settings.AudioSection.sfxVolume')"
        @commit="previewSfx"
      />
      <button
        ref="chooser"
        type="button"
        class="min-h-14 w-full flex items-center gap-3 rounded-xl px-3 py-2 text-left outline-none transition-colors hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-white/5 dark:focus-visible:ring-brand-300"
        @click="choosing = true"
      >
        <span class="i-carbon-settings shrink-0 text-xl text-brand-ink" aria-hidden="true" />
        <span class="min-w-0 flex flex-1 flex-col gap-0.5">
          <span class="text-sm font-medium">{{ t('components.settings.AudioSection.choose') }}</span>
          <span class="text-xs text-gray-500 dark:text-gray-400">
            {{ t(`components.settings.SettingsSounds.presets.${profile ?? 'custom'}.label`) }}
          </span>
        </span>
        <span class="i-carbon-chevron-right shrink-0 text-gray-400" aria-hidden="true" />
      </button>
    </SettingsGroup>
    <p
      v-if="!audio.isSfxEnabled"
      class="px-3 text-xs text-amber-700 -mt-2 dark:text-amber-300"
      role="status"
    >
      {{ t('components.settings.AudioSection.sfxOffHint') }}
    </p>
  </div>
</template>
