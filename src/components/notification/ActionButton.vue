<script setup lang="ts">
import type { NotificationAction } from '~/type/notification'
import { actionBlockedReason } from '~/utils/notificationActions'

/**
 * Shortcut button of a notification (journal line and toast). When the target
 * cannot be reached right now (fight, arena, locked zone…), the button is
 * disabled and the reason is written under it.
 */
const props = defineProps<{
  action: NotificationAction
  /** Taller button, for the toasts. */
  large?: boolean
}>()
const emit = defineEmits<{ (e: 'run'): void }>()

const reason = computed(() => actionBlockedReason(props.action))
const icon = computed(() => props.action.kind === 'travel'
  ? 'i-carbon-arrow-right'
  : 'i-carbon-launch')
</script>

<template>
  <div class="mt-1.5 flex flex-col items-start gap-0.5">
    <button
      type="button"
      class="n-action inline-flex items-center gap-1 border rounded-md px-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      :class="large ? 'min-h-8 px-2.5' : 'min-h-7'"
      :disabled="!!reason"
      @click.stop="emit('run')"
    >
      <span :class="icon" aria-hidden="true" />
      {{ action.label }}
    </button>
    <span v-if="reason" class="text-[11px] text-gray-500 leading-tight dark:text-gray-400">{{ reason }}</span>
  </div>
</template>

<style scoped>
.n-action {
  color: var(--c);
  border-color: color-mix(in srgb, var(--c) 55%, transparent);
  transition:
    color 0.15s,
    background-color 0.15s;
}

.dark .n-action {
  color: color-mix(in srgb, var(--c) 65%, white);
}

.n-action:hover:not(:disabled),
.dark .n-action:hover:not(:disabled) {
  color: #fff;
  background: var(--c);
}

.n-action:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
</style>
