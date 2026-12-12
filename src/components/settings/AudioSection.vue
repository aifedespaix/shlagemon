<script setup lang="ts">
import CharacterThemes from './CharacterThemes.vue'
import SettingsGroup from './SettingsGroup.vue'
import SettingsVolume from './SettingsVolume.vue'

const { t } = useI18n()
const audio = useAudioStore()

/** Short sample so the player hears the new effects level. */
function previewSfx() {
  audio.playTypingSfx()
}
</script>

<template>
  <div class="flex flex-col gap-5">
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
    </SettingsGroup>
    <p
      v-if="!audio.isSfxEnabled"
      class="px-3 text-xs text-amber-700 -mt-2 dark:text-amber-300"
      role="status"
    >
      {{ t('components.settings.AudioSection.sfxOffHint') }}
    </p>
    <SettingsGroup :title="t('components.settings.AudioSection.characters')">
      <CharacterThemes />
    </SettingsGroup>
  </div>
</template>
