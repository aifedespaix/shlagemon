<script setup lang="ts">
import { storeToRefs } from 'pinia'
import SettingsGroup from './SettingsGroup.vue'
import SettingsPalette from './SettingsPalette.vue'
import SettingsToggle from './SettingsToggle.vue'

const { t } = useI18n()
const accessibility = useAccessibilityStore()
const { autoHideTooltips, reduceMotionOverride, zoneTravelMode } = storeToRefs(accessibility)
const reduceMotion = useReducedMotion()
const TRAVEL_MODES = ['full', 'fast', 'off'] as const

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
      <div class="flex flex-col gap-2 px-3 py-2">
        <div>
          <div class="text-sm font-semibold">
            {{ t('components.settings.DisplaySection.zoneTravel.label') }}
          </div>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            {{ t('components.settings.DisplaySection.zoneTravel.description') }}
          </p>
        </div>
        <div class="flex gap-1" role="radiogroup" :aria-label="t('components.settings.DisplaySection.zoneTravel.label')">
          <UiButton
            v-for="mode in TRAVEL_MODES"
            :key="mode"
            size="sm"
            native-type="button"
            class="min-h-11 flex-1"
            :variant="zoneTravelMode === mode ? 'plain' : 'outline'"
            role="radio"
            :aria-checked="zoneTravelMode === mode"
            @click="zoneTravelMode = mode"
          >
            {{ t(`components.settings.DisplaySection.zoneTravel.${mode}`) }}
          </UiButton>
        </div>
      </div>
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
