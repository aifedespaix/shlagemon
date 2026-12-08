<script setup lang="ts">
/**
 * Icon of a PC app: an icon class (`i-…`), or the path of a drawn logo
 * (starting with `/`), such as Touitère's bird.
 */
defineProps<{
  icon: string
}>()
</script>

<template>
  <img v-if="icon.startsWith('/')" :src="icon" alt="" aria-hidden="true" class="object-contain" draggable="false">
  <span v-else :class="icon" aria-hidden="true" />
</template>
