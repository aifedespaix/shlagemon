<script setup lang="ts">
/**
 * Le seul bouton « retour au village » : même teinte, même libellé et même
 * place sur tous les lieux (PC en haut à gauche, mobile en bas à gauche).
 */
defineProps<{ large?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <UiButton
    variant="tonal"
    tone="brand"
    :size="large ? 'lg' : 'sm'"
    native-type="button"
    :class="large ? 'min-h-12 w-32 shrink-0' : 'shrink-0'"
    :aria-label="t('components.layout.VillageExit.aria')"
    data-test="village-exit"
  >
    <div class="i-carbon:arrow-left" aria-hidden="true" />
    <span>{{ t('components.layout.VillageExit.label') }}</span>
  </UiButton>
</template>
