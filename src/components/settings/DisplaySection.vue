<script setup lang="ts">
import { storeToRefs } from 'pinia'
import SettingsGroup from './SettingsGroup.vue'
import SettingsPalette from './SettingsPalette.vue'
import SettingsToggle from './SettingsToggle.vue'

const { t } = useI18n()
const accessibility = useAccessibilityStore()
const { autoHideTooltips, reduceMotionOverride, zoneTravelAnimation } = storeToRefs(accessibility)
const reduceMotion = useReducedMotion()

/** Reflects the effective state; toggling stores an explicit choice. */
const reduceMotionModel = computed({
  get: () => reduceMotion.value,
  set: (value: boolean) => accessibility.setReduceMotionOverride(value),
})
</script>

<template>
  <div class="flex flex-col gap-5">
    <SettingsGroup :title="t('components.settings.DisplaySection.palette')">
      <SettingsPalette />
    </SettingsGroup>
    <SettingsGroup :title="t('components.settings.DisplaySection.motion')">
      <SettingsToggle
        v-model="reduceMotionModel"
        :label="t('components.settings.DisplaySection.reduceMotion.label')"
        :description="t('components.settings.DisplaySection.reduceMotion.description')"
      />
      <SettingsToggle
        v-model="zoneTravelAnimation"
        :label="t('components.settings.DisplaySection.zoneTravel.label')"
        :description="t('components.settings.DisplaySection.zoneTravel.description')"
      />
      <div v-if="reduceMotionOverride !== null" class="px-3 pb-2">
        <UiButton
          size="sm"
          variant="outline"
          native-type="button"
          class="min-h-11"
          @click="accessibility.setReduceMotionOverride(null)"
        >
          <div class="i-carbon-reset mr-2" aria-hidden="true" />
          {{ t('components.settings.DisplaySection.reduceMotion.reset') }}
        </UiButton>
      </div>
    </SettingsGroup>
    <SettingsGroup :title="t('components.settings.DisplaySection.tooltips')">
      <SettingsToggle
        v-model="autoHideTooltips"
        :label="t('components.settings.DisplaySection.autoHide.label')"
        :description="t('components.settings.DisplaySection.autoHide.description')"
      />
    </SettingsGroup>
  </div>
</template>
