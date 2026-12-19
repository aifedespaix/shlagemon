<script setup lang="ts">
import { useDexDetailModalStore } from '~/stores/dexDetailModal'

const modal = useDexDetailModalStore()
</script>

<template>
  <UiModal
    v-model="modal.isVisible"
    content-padding="none"
    :golden-border="modal.mon?.rarity >= 100"
    @close="modal.close()"
  >
    <ShlagemonDetail
      :mon="modal.mon"
      :fight="modal.inFight"
      :live="modal.live"
      @release="modal.close()"
      @active="modal.close()"
    />
  </UiModal>
</template>
