<script setup lang="ts">
import type { NotificationEntry } from '~/type/notification'
import { CATEGORY_META } from '~/utils/notifications'

/** One line of the notification journal. */
const props = defineProps<{
  entry: NotificationEntry
  /** Just arrived while the panel is open: plays a short pop. */
  fresh?: boolean
}>()
const emit = defineEmits<{
  (e: 'action'): void
  (e: 'pin'): void
  (e: 'remove'): void
}>()
const { t } = useI18n()
const { when, full } = useNotificationTime()
const meta = computed(() => CATEGORY_META[props.entry.category])
const category = computed(() => t(`components.notification.Panel.categories.${props.entry.category}`))
const actionIcon = computed(() => props.entry.action?.kind === 'travel'
  ? 'i-carbon-arrow-right'
  : 'i-carbon-launch')
</script>

<template>
  <li
    class="n-row group relative flex gap-2 rounded-lg p-2"
    :class="{ 'is-important': entry.level === 2, 'is-unread': !entry.read, 'is-fresh': fresh }"
    :style="{ '--c': meta.color }"
    :title="full(entry.at)"
    :data-notification-id="entry.id"
  >
    <NotificationTile :entry="entry" />
    <div class="min-w-0 flex-1">
      <div class="flex items-baseline gap-1.5">
        <span class="n-cat truncate text-[11px] font-bold">{{ category }}</span>
        <span v-if="entry.count > 1" class="rounded-full bg-gray-100 px-1.5 text-[11px] text-gray-600 tabular-nums dark:bg-gray-800 dark:text-gray-300">×<UiNum :value="entry.count" /></span>
        <span v-if="entry.pinned" class="i-carbon-pin-filled text-xs text-gray-500" :aria-label="t('components.notification.Panel.pinned')" />
        <time class="ml-auto shrink-0 text-[11px] text-gray-500 tabular-nums dark:text-gray-400" :datetime="new Date(entry.at).toISOString()">{{ when(entry.at) }}</time>
      </div>
      <p class="break-words text-sm leading-snug" :class="{ 'font-semibold': entry.level === 2 }">
        {{ entry.text }}
      </p>
      <button
        v-if="entry.action"
        type="button"
        class="n-action mt-1.5 min-h-7 inline-flex items-center gap-1 border rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        @click="emit('action')"
      >
        <span :class="actionIcon" aria-hidden="true" />
        {{ entry.action.label }}
      </button>
    </div>
    <div class="n-tools absolute right-1 top-5 flex gap-0.5">
      <button
        type="button"
        class="h-7 w-7 flex items-center justify-center rounded-md bg-white/90 text-gray-500 dark:bg-gray-900/90 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
        :aria-label="entry.pinned ? t('components.notification.Panel.unpin') : t('components.notification.Panel.pin')"
        :aria-pressed="entry.pinned"
        @click="emit('pin')"
      >
        <span :class="entry.pinned ? 'i-carbon-pin-filled' : 'i-carbon-pin'" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="h-7 w-7 flex items-center justify-center rounded-md bg-white/90 text-gray-500 dark:bg-gray-900/90 dark:text-gray-400 hover:text-rose-500"
        :aria-label="t('components.notification.Panel.remove')"
        @click="emit('remove')"
      >
        <span class="i-carbon-close" aria-hidden="true" />
      </button>
    </div>
  </li>
</template>

<style scoped>
.n-row {
  transition: background-color 0.15s;
}

.n-row:hover {
  background: color-mix(in srgb, currentColor 6%, transparent);
}

.n-cat {
  color: var(--c);
}

.dark .n-cat,
.dark .n-action {
  color: color-mix(in srgb, var(--c) 65%, white);
}

.n-action {
  color: var(--c);
  border-color: color-mix(in srgb, var(--c) 55%, transparent);
}

.n-action:hover,
.dark .n-action:hover {
  color: #fff;
  background: var(--c);
}

.n-row.is-important {
  background: color-mix(in srgb, var(--c) 11%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 40%, transparent);
}

.n-row.is-unread::before {
  content: '';
  position: absolute;
  left: -2px;
  top: 50%;
  width: 5px;
  height: 5px;
  margin-top: -2.5px;
  border-radius: 9999px;
  background: #e11d48;
}

.n-tools {
  opacity: 0;
  transition: opacity 0.12s;
}

.n-row:hover .n-tools,
.n-row:focus-within .n-tools {
  opacity: 1;
}

@media (hover: none) {
  .n-tools {
    opacity: 0.6;
    position: static;
    flex-direction: column;
  }

  .n-tools button {
    background: transparent;
  }
}

.n-row.is-fresh {
  animation:
    n-pop 0.7s cubic-bezier(0.2, 1.4, 0.4, 1),
    n-flash 2.2s ease-out;
}

@keyframes n-pop {
  0% {
    opacity: 0;
    transform: scale(0.88) translateY(-10px);
  }
  60% {
    transform: scale(1.03);
  }
  100% {
    opacity: 1;
    transform: none;
  }
}

@keyframes n-flash {
  0%,
  35% {
    box-shadow:
      inset 0 0 0 2px var(--c),
      0 0 14px color-mix(in srgb, var(--c) 60%, transparent);
  }
  100% {
    box-shadow: inset 0 0 0 2px transparent;
  }
}

html.reduce-motion .n-row.is-fresh {
  animation: none;
}
</style>
