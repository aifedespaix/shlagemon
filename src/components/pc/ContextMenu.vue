<script setup lang="ts">
import type { PcMenuEntry, PcMenuItem } from '~/composables/usePcContextMenu'
import { usePcContextMenuHost } from '~/composables/usePcContextMenu'

/**
 * Menu of a right click (or a long press) on the computer: a floating list on
 * a wide screen, a sheet at the bottom of the screen on a narrow one.
 */
defineProps<{
  /** Narrow screen: draw a bottom sheet. */
  sheet: boolean
}>()

const { t } = useI18n()
const { state, close } = usePcContextMenuHost()

const root = ref<HTMLElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const position = ref({ left: 0, top: 0 })
/** Id of the entries whose sub-list is open. */
const opened = ref<string[]>([])

watch(state, async (next) => {
  opened.value = []
  if (!next)
    return
  await nextTick()
  const host = root.value?.parentElement?.getBoundingClientRect()
  const box = menu.value
  if (!host || !box)
    return
  position.value = {
    left: Math.max(4, Math.min(next.x - host.left, host.width - box.offsetWidth - 4)),
    top: Math.max(4, Math.min(next.y - host.top, host.height - box.offsetHeight - 4)),
  }
  box.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
})

function activate(item: PcMenuItem) {
  if (item.disabled)
    return
  if (item.children) {
    opened.value = opened.value.includes(item.id)
      ? opened.value.filter(id => id !== item.id)
      : [...opened.value, item.id]
    return
  }
  close()
  item.run?.()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.stopPropagation()
    close()
  }
}

function entries(list: PcMenuEntry[]) {
  return list.map((entry, i) => ({
    entry,
    key: entry === 'separator'
      ? `sep${i}`
      : entry.id,
  }))
}
</script>

<template>
  <div ref="root" class="contents">
    <template v-if="state">
      <div
        class="absolute inset-0 z-[3000]"
        :class="sheet ? 'bg-black/40' : ''"
        @pointerdown.stop="close"
        @contextmenu.prevent.stop="close"
      />
      <div
        ref="menu"
        role="menu"
        class="absolute z-[3001] border border-gray-200 bg-white p-1 text-sm text-gray-900 shadow-2xl dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
        :class="sheet ? 'inset-x-0 bottom-0 rounded-t-2xl pb-3' : 'min-w-52 rounded-lg'"
        :style="sheet ? undefined : { left: `${position.left}px`, top: `${position.top}px` }"
        :aria-label="t('components.pc.ContextMenu.label')"
        @keydown="onKeydown"
      >
        <span v-if="sheet" class="mx-auto mb-1 mt-1 block h-1 w-10 rounded-full bg-gray-300 dark:bg-gray-600" aria-hidden="true" />
        <template v-for="{ entry, key } in entries(state.items)" :key="key">
          <hr v-if="entry === 'separator'" class="my-1 border-gray-200 dark:border-gray-700">
          <template v-else>
            <button
              type="button"
              role="menuitem"
              class="w-full flex items-center gap-2 rounded-md px-2.5 text-left hover:bg-gray-100 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-700"
              :class="[sheet ? 'min-h-12 text-base' : 'min-h-8', entry.danger ? 'text-red-600 dark:text-red-400' : '']"
              :disabled="entry.disabled"
              :aria-expanded="entry.children ? opened.includes(entry.id) : undefined"
              @click="activate(entry)"
            >
              <span v-if="entry.icon" :class="entry.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
              <span v-else class="h-4 w-4 shrink-0" aria-hidden="true" />
              <span class="min-w-0 flex-1 truncate">{{ entry.label }}</span>
              <span
                v-if="entry.children"
                class="i-carbon:chevron-down h-4 w-4 shrink-0 transition-transform"
                :class="opened.includes(entry.id) ? 'rotate-180' : ''"
                aria-hidden="true"
              />
            </button>
            <div v-if="entry.children && opened.includes(entry.id)" class="ml-4 border-l border-gray-200 pl-1 dark:border-gray-700">
              <button
                v-for="child in entry.children"
                :key="child.id"
                type="button"
                role="menuitem"
                class="w-full flex items-center gap-2 rounded-md px-2.5 text-left hover:bg-gray-100 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-700"
                :class="sheet ? 'min-h-12 text-base' : 'min-h-8'"
                :disabled="child.disabled"
                @click="activate(child)"
              >
                <span v-if="child.icon" :class="child.icon" class="h-4 w-4 shrink-0" aria-hidden="true" />
                <span class="min-w-0 flex-1 truncate">{{ child.label }}</span>
              </button>
            </div>
          </template>
        </template>
      </div>
    </template>
  </div>
</template>
