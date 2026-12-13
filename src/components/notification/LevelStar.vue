<script setup lang="ts">
import type { NotificationLevel } from '~/type/notification'

/** Star of an importance level: big and full (important), medium (useful), small and hollow (trace). */
defineProps<{ level: NotificationLevel }>()
</script>

<template>
  <span
    class="inline-block"
    :class="level === 2 ? 'i-carbon-star-filled text-xl' : level === 1 ? 'i-carbon-star-filled text-sm' : 'i-carbon-star text-[11px]'"
    aria-hidden="true"
  />
</template>
