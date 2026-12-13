<script setup lang="ts">
import type { NotificationEntry } from '~/type/notification'
import { CATEGORY_META } from '~/utils/notifications'

/** Colored tile with the icon of a notification category. Full color for the important ones. */
const props = defineProps<{ entry: Pick<NotificationEntry, 'category' | 'level'> }>()
const meta = computed(() => CATEGORY_META[props.entry.category])
</script>

<template>
  <span
    class="n-tile h-8 w-8 flex shrink-0 items-center justify-center rounded-lg text-lg"
    :class="{ 'is-strong': entry.level === 2 }"
    :style="{ '--c': meta.color }"
    aria-hidden="true"
  >
    <span :class="meta.icon" />
  </span>
</template>

<style scoped>
.n-tile {
  color: var(--c);
  background: color-mix(in srgb, var(--c) 16%, transparent);
}

.n-tile.is-strong {
  color: #fff;
  background: var(--c);
}
</style>
