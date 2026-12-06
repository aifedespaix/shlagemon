<script setup lang="ts">
import { storeToRefs } from 'pinia'

const { t } = useI18n()
const accessibility = useAccessibilityStore()
const { autoHideTooltips, reduceMotionOverride } = storeToRefs(accessibility)
const reduceMotion = useReducedMotion()

/** Reflects the effective state; toggling stores an explicit choice. */
const reduceMotionModel = computed({
  get: () => reduceMotion.value,
  set: (value: boolean) => accessibility.setReduceMotionOverride(value),
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <h3 class="text-center text-lg font-bold">
      {{ t('components.settings.SettingsModal.tabs.accessibility') }}
    </h3>
    <UiCheckBox v-model="autoHideTooltips">
      {{ t('components.settings.AccessibilityTab.autoHide.label') }}
    </UiCheckBox>
    <p class="text-xs opacity-80">
      {{ t('components.settings.AccessibilityTab.autoHide.description') }}
    </p>
    <UiCheckBox v-model="reduceMotionModel">
      {{ t('components.settings.AccessibilityTab.reduceMotion.label') }}
    </UiCheckBox>
    <p class="text-xs opacity-80">
      {{ t('components.settings.AccessibilityTab.reduceMotion.description') }}
    </p>
    <UiButton
      v-if="reduceMotionOverride !== null"
      size="xs"
      variant="outline"
      native-type="button"
      class="self-start"
      @click="accessibility.setReduceMotionOverride(null)"
    >
      {{ t('components.settings.AccessibilityTab.reduceMotion.reset') }}
    </UiButton>
  </div>
</template>
