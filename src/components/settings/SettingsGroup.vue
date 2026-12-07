<script setup lang="ts">
/** Titled group of settings inside a section. */
defineProps<{ title?: string }>()
</script>

<template>
  <section class="flex flex-col gap-1">
    <h4 v-if="title" class="px-3 text-xs text-gray-500 font-semibold tracking-wide uppercase dark:text-gray-400">
      {{ title }}
    </h4>
    <div class="flex flex-col gap-1 rounded-2xl bg-gray-50 p-1 dark:bg-white/5">
      <slot />
    </div>
  </section>
</template>
