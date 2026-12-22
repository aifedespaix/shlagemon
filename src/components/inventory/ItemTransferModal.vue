<script setup lang="ts">
/** « Racket » : l'objet change de porteur, après confirmation. */
const store = useItemTransferStore()
const { t } = useI18n()

const open = computed({
  get: () => !!(store.item && store.from && store.to),
  set: (value: boolean) => {
    if (!value)
      store.cancel()
  },
})
</script>

<template>
  <UiModal v-model="open" size="sm" :title="t('components.inventory.ItemTransferModal.title')">
    <div v-if="store.item && store.from && store.to" class="flex flex-col items-center gap-3 text-sm">
      <div class="flex items-center justify-center gap-3">
        <div class="w-20 flex flex-col items-center gap-1">
          <ShlagemonImage :id="store.from.base.id" :alt="t(store.from.base.name)" :shiny="store.from.isShiny" :ultra="store.from.isUltra" class="aspect-1 object-contain h-16! w-16!" />
          <span class="w-full truncate text-center text-xs font-semibold">{{ t(store.from.base.name) }}</span>
        </div>
        <div class="flex flex-col items-center gap-1">
          <ItemVisual :item="store.item" :alt="t(store.item.name)" class="h-8 w-8" />
          <span class="i-carbon-arrow-right h-5 w-5 text-gray-400" aria-hidden="true" />
        </div>
        <div class="w-20 flex flex-col items-center gap-1">
          <ShlagemonImage :id="store.to.base.id" :alt="t(store.to.base.name)" :shiny="store.to.isShiny" :ultra="store.to.isUltra" class="aspect-1 object-contain h-16! w-16!" />
          <span class="w-full truncate text-center text-xs font-semibold">{{ t(store.to.base.name) }}</span>
        </div>
      </div>
      <p class="text-center">
        {{ t('components.inventory.ItemTransferModal.text', { from: t(store.from.base.name), to: t(store.to.base.name), item: t(store.item.name) }) }}
      </p>
      <p v-if="store.replaced" class="text-center text-xs text-gray-500 dark:text-gray-400">
        {{ t('components.inventory.ItemTransferModal.replaced', { to: t(store.to.base.name), item: t(store.replaced.name) }) }}
      </p>
      <div class="w-full flex gap-2">
        <UiButton variant="outline" tone="neutral" class="flex-1 justify-center" @click="store.cancel()">
          {{ t('components.inventory.ItemTransferModal.cancel') }}
        </UiButton>
        <UiButton class="flex-1 justify-center" @click="store.confirm()">
          {{ t('components.inventory.ItemTransferModal.confirm') }}
        </UiButton>
      </div>
    </div>
  </UiModal>
</template>
