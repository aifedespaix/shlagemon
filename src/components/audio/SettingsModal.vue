<script setup lang="ts">
import AudioSection from '../settings/AudioSection.vue'

/**
 * Quick audio panel opened from the header. Bottom sheet on mobile (close
 * button and "Terminé" within thumb reach, swipe down to dismiss), compact
 * centred dialog on desktop. Content is shared with Settings > Audio.
 */
const props = defineProps<{
  modelValue: boolean
  /** Opens straight on the « à la carte » choice of effects. */
  advanced?: boolean
}>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const { t } = useI18n()

const show = computed<boolean>({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})
</script>

<template>
  <UiModal v-model="show" size="sm" content-padding="none">
    <template #title>
      <span class="i-carbon-volume-up text-xl text-brand-ink" aria-hidden="true" />
      {{ t('components.audio.SettingsModal.title') }}
    </template>
    <div class="px-4 py-2">
      <AudioSection :advanced="props.advanced" />
    </div>
    <template #footer>
      <UiButton variant="plain" tone="brand" size="lg" block native-type="button" @click="show = false">
        {{ t('components.audio.SettingsModal.done') }}
      </UiButton>
    </template>
  </UiModal>
</template>
