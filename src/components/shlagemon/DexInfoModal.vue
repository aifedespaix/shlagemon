<script setup lang="ts">
import { useDexInfoModalStore } from '~/stores/dexInfoModal'

const modal = useDexInfoModalStore()
</script>

<template>
  <UiModal
    v-model="modal.isVisible"
    content-padding="none"
    :golden-border="modal.mon?.rarity === 100"
    @close="modal.close()"
  >
    <ShlagemonFightInfo v-if="modal.mon" :mon="modal.mon" :own="modal.own" :live="modal.live" />
  </UiModal>
</template>
