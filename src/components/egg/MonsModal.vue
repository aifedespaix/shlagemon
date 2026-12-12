<script setup lang="ts">
const modal = useEggMonsModalStore()
const { t } = useI18n()

const owned = useKnownShlagemon()
</script>

<template>
  <UiModal v-model="modal.isVisible">
    <template #title>
      <div v-if="modal.item?.icon" class="h-6 w-6" :class="[modal.item.icon, modal.item.iconClass]" />
      {{ t('components.egg.MonsModal.title', { name: modal.item ? t(modal.item.name) : '' }) }}
    </template>

    <div class="flex flex-wrap justify-center gap-2 overflow-auto p-2">
      <div
        v-for="mon in modal.mons"
        :key="mon.id"
        class="flex flex-col items-center"
      >
        <ShlagemonImage
          v-if="owned(mon.id)"
          :id="mon.id"
          :alt="t(mon.name)"
          class="min-h-16 min-w-16 object-contain max-w-24!"
        />
        <ShlagemonSilhouette
          v-else
          :id="mon.id"
          class="min-h-16 min-w-16 object-contain max-w-24!"
        />
        <span v-if="owned(mon.id)">{{ t(mon.name) }}</span>
        <span v-else class="text-lg opacity-60" aria-label="?">?</span>
      </div>
    </div>
  </UiModal>
</template>
