<script setup lang="ts">
defineProps<{ title?: string, note?: string }>()
</script>

<template>
  <section class="min-w-0 border border-gray-200 rounded-lg bg-white p-2.5 dark:border-gray-800 dark:bg-gray-900">
    <h3 v-if="title" class="mb-1.5 flex items-baseline justify-between gap-2 text-sm font-bold">
      {{ title }}
      <small v-if="note" class="text-xs font-normal opacity-60">{{ note }}</small>
    </h3>
    <slot />
  </section>
</template>
