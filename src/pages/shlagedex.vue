<script setup lang="ts">
const { t } = useI18n()
usePageHead({
  title: () => t('pages.shlagedex.title'),
  description: () => t('pages.shlagedex.description'),
})
</script>

<template>
  <div class="mb-4 h-full min-h-128 md:m-0 -mx-2 -mt-2 md:mb-4">
    <DeckPokedex />
    <ShlagemonTypeChartModal />
    <ShlagemonTypeInfoModal />
    <ComboBookModal />
  </div>
</template>
