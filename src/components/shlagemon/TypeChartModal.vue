<script setup lang="ts">
const { t } = useI18n()
const modal = useTypeChartModalStore()
</script>

<template>
  <UiModal v-model="modal.isVisible" size="lg">
    <template #title>
      <div class="i-carbon-data-table" />
      {{ t('components.shlagemon.TypeChartModal.title') }}
    </template>
    <ShlagemonTypeChart v-model:highlight="modal.highlight" />
  </UiModal>
</template>
