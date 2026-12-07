<script setup lang="ts">
import SettingsGroup from './SettingsGroup.vue'
import SettingsVolume from './SettingsVolume.vue'

const { t } = useI18n()
const audio = useAudioStore()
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
    <SettingsGroup :title="t('components.settings.AudioSection.sfx')">
      <SettingsVolume
        v-model:enabled="audio.isSfxEnabled"
        v-model:volume="audio.sfxVolume"
        :label="t('components.settings.AudioSection.sfxLabel')"
        :description="t('components.settings.AudioSection.sfxDescription')"
        :slider-label="t('components.settings.AudioSection.sfxVolume')"
      />
    </SettingsGroup>
  </div>
</template>
