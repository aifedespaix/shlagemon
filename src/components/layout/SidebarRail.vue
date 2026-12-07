<script setup lang="ts">
import type { BadgeColor } from '~/type/badge'
import type { SidebarTool } from '~/utils/sidebarLayout'

/**
 * Narrow icon bar of the left column. One button per tool, each with its
 * "new" badge, plus a button that reduces the column to this rail or deploys it.
 */
export interface RailItem {
  id: SidebarTool
  title: string
  icon: string
  badge: number
  badgeColor: BadgeColor
  /** Tool shown in the flyout, or the open panel when the column is deployed. */
  active: boolean
  shortcut: string
}

defineProps<{
  items: RailItem[]
  railed: boolean
  label: string
  toggleLabel: string
}>()

const emit = defineEmits<{
  (e: 'select', id: SidebarTool): void
  (e: 'toggle'): void
}>()
</script>

<template>
  <nav class="sidebar-rail h-full w-12 flex flex-col items-center gap-1 border border-gray-200 rounded bg-white py-1.5 dark:border-gray-800 dark:bg-gray-900" :aria-label="label">
    <button
      v-for="item in items"
      :key="item.id"
      type="button"
      class="relative h-9 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 dark:hover:bg-gray-800 dark:hover:text-white"
      :class="item.active ? 'bg-teal-400/15 text-teal-600 dark:text-teal-300' : ''"
      :title="`${item.title} (${item.shortcut})`"
      :aria-label="item.title"
      :aria-pressed="item.active"
      @click="emit('select', item.id)"
    >
      <span v-if="item.active" class="absolute bottom-2 left-0 top-2 w-0.5 rounded bg-teal-400" aria-hidden="true" />
      <div :class="item.icon" class="h-5 w-5" aria-hidden="true" />
      <UiBadge v-if="item.badge > 0" :color="item.badgeColor" size="xs" class="-right-1 -top-1" inner>
        {{ item.badge }}
      </UiBadge>
    </button>
    <div class="flex-1" />
    <button
      type="button"
      class="h-9 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 dark:hover:bg-gray-800 dark:hover:text-white"
      :title="`${toggleLabel} ( [ )`"
      :aria-label="toggleLabel"
      :aria-expanded="!railed"
      @click="emit('toggle')"
    >
      <div :class="railed ? 'i-carbon-chevron-right' : 'i-carbon-chevron-left'" class="h-5 w-5" aria-hidden="true" />
    </button>
  </nav>
</template>
