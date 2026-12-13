<script setup lang="ts">
import type { Item } from '~/type/item'
import { itemFilter } from '~/utils/itemVisual'

/** Icône d'un objet (icône vectorielle ou image), sans libellé. */
defineProps<{ item: Item }>()
</script>

<template>
  <span class="inline-block h-8 w-8 shrink-0" aria-hidden="true">
    <span v-if="item.icon" :class="[item.icon, item.iconClass]" class="block size-full" />
    <img v-else-if="item.image" :src="item.image" alt="" class="size-full object-contain" :style="itemFilter(item)">
  </span>
</template>
