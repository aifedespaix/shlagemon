<script setup lang="ts">
const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'confirm'): void
  (e: 'export'): void
}>()

const { t } = useI18n()
</script>

<template>
  <UiModal
    :model-value="props.modelValue"
    :aria-label="t('components.home.NewGameModal.title')"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div role="alertdialog" class="flex flex-col gap-4 p-1">
      <h2 class="text-lg font-bold">
        {{ t('components.home.NewGameModal.title') }}
      </h2>
      <p class="text-sm text-gray-600 dark:text-gray-300">
        {{ t('components.home.NewGameModal.warning') }}
      </p>
      <div class="flex flex-col gap-2">
        <UiButton variant="outline" tone="neutral" block class="min-h-11 gap-2" @click="emit('export')">
          <span class="i-carbon-export" aria-hidden="true" />
          {{ t('components.home.NewGameModal.export') }}
        </UiButton>
        <UiButton type="danger" block class="min-h-11 gap-2" @click="emit('confirm')">
          <span class="i-carbon-trash-can" aria-hidden="true" />
          {{ t('components.home.NewGameModal.confirm') }}
        </UiButton>
        <UiButton variant="ghost" tone="neutral" block class="min-h-11" @click="emit('update:modelValue', false)">
          {{ t('components.home.NewGameModal.cancel') }}
        </UiButton>
      </div>
    </div>
  </UiModal>
</template>
