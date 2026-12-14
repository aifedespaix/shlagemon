<script setup lang="ts">
/**
 * Confirmation shown when « back » is pressed in a wild zone with nothing open:
 * the last layer, before leaving for the main menu.
 */
const emit = defineEmits<{ confirm: [] }>()
const { t } = useI18n()
const back = useBackNavigationStore()

function confirm() {
  back.confirmOpen = false
  emit('confirm')
}
</script>

<template>
  <UiModal v-model="back.confirmOpen" size="sm" :title="t('components.layout.QuitConfirm.title')">
    <p class="text-sm">
      {{ t('components.layout.QuitConfirm.text') }}
    </p>
    <template #footer>
      <div class="flex gap-2">
        <UiButton variant="outline" size="lg" block native-type="button" @click="back.confirmOpen = false">
          {{ t('components.layout.QuitConfirm.stay') }}
        </UiButton>
        <UiButton variant="plain" tone="brand" size="lg" block native-type="button" @click="confirm">
          {{ t('components.layout.QuitConfirm.leave') }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
