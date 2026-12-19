<script setup lang="ts">
import type { Item } from '~/type/item'

/** Icône d'un objet (icône vectorielle ou image), sans libellé. */
defineProps<{ item: Item }>()
</script>

<template>
  <span class="inline-block h-8 w-8 shrink-0" aria-hidden="true">
    <ItemVisual :item="item" class="block size-full" />
  </span>
</template>
