<script setup lang="ts">
import type { PcMenuEntry } from '~/composables/usePcContextMenu'
import { usePcContextMenu } from '~/composables/usePcContextMenu'
import { usePcFilesStore } from '~/stores/pcFiles'
import { cellAt, DESKTOP_CELL, desktopGrid, layoutIcons } from '~/utils/pcDesktopGrid'

/**
 * Icons of the desktop on a grid: the player picks one up and drops it in
 * another cell (the icon that was there takes its place).
 */
export interface DesktopEntry {
  id: string
  label: string
  /** Accessible name when it differs from the label (unread count). */
  aria?: string
  icon: string
  tile: string
  badge?: number
  /** Label of the « new » pill of an app that just arrived. */
  fresh?: string
  /** Right click / long press menu of this icon. */
  menu?: () => PcMenuEntry[]
}

const props = defineProps<{
  entries: DesktopEntry[]
  width: number
  height: number
}>()

const emit = defineEmits<{
  open: [id: string]
}>()

const files = usePcFilesStore()
const { handlers } = usePcContextMenu()

const grid = computed(() => desktopGrid(props.width, props.height, props.entries.length))
const cells = computed(() => layoutIcons(props.entries.map(e => e.id), files.slots, grid.value))

/** Pixels of the top-left corner of a cell. */
function origin(col: number, row: number) {
  return {
    left: DESKTOP_CELL.pad + col * DESKTOP_CELL.width,
    top: DESKTOP_CELL.pad + row * DESKTOP_CELL.height,
  }
}

const HOLD_MS = 350
const MOVE_PX = 6

interface Drag {
  id: string
  pointer: number
  startX: number
  startY: number
  startedAt: number
  active: boolean
  dx: number
  dy: number
}
const drag = ref<Drag | null>(null)
/** The click that ends a drag must not open the app. */
let swallowClick = false
const root = ref<HTMLElement | null>(null)

function onDown(event: PointerEvent, id: string) {
  if (event.button !== 0)
    return
  drag.value = {
    id,
    pointer: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    startedAt: Date.now(),
    active: false,
    dx: 0,
    dy: 0,
  }
}

function onMove(event: PointerEvent) {
  const d = drag.value
  if (!d || d.pointer !== event.pointerId)
    return
  const dx = event.clientX - d.startX
  const dy = event.clientY - d.startY
  if (!d.active) {
    if (Math.hypot(dx, dy) < MOVE_PX)
      return
    // A finger must hold first, so a quick swipe is not a drag.
    if (event.pointerType !== 'mouse' && Date.now() - d.startedAt < HOLD_MS) {
      drag.value = null
      return
    }
    d.active = true
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  }
  d.dx = dx
  d.dy = dy
}

function onUp(event: PointerEvent) {
  const d = drag.value
  if (!d || d.pointer !== event.pointerId)
    return
  drag.value = null
  if (!d.active)
    return
  swallowClick = true
  setTimeout(() => {
    swallowClick = false
  }, 0)
  const host = root.value?.getBoundingClientRect()
  const from = cells.value[d.id]
  if (!host || !from)
    return
  const { left, top } = origin(from.col, from.row)
  const target = cellAt(
    left + d.dx + DESKTOP_CELL.width / 2,
    top + d.dy + DESKTOP_CELL.height / 2,
    grid.value,
  )
  if (target.col === from.col && target.row === from.row)
    return
  const other = Object.entries(cells.value).find(([id, c]) => id !== d.id && c.col === target.col && c.row === target.row)?.[0]
  files.placeIcon(d.id, target)
  if (other)
    files.placeIcon(other, from)
}

function onClick(id: string) {
  if (swallowClick)
    return
  emit('open', id)
}

function iconStyle(id: string) {
  const cell = cells.value[id]
  if (!cell)
    return undefined
  const { left, top } = origin(cell.col, cell.row)
  const d = drag.value
  const moving = d?.active && d.id === id
  return {
    left: `${left}px`,
    top: `${top}px`,
    transform: moving
      ? `translate(${d.dx}px, ${d.dy}px)`
      : undefined,
    zIndex: moving ? 5 : undefined,
  }
}

const innerHeight = computed(() => DESKTOP_CELL.pad * 2 + grid.value.rows * DESKTOP_CELL.height)

/** Puts every icon back in its first free cell. */
function resetLayout() {
  files.slots = {}
}
defineExpose({ resetLayout })
</script>

<template>
  <div ref="root" class="absolute inset-0 overflow-x-hidden overflow-y-auto">
    <ul class="relative" :style="{ height: `${innerHeight}px` }" role="list">
      <li
        v-for="entry in entries"
        :key="entry.id"
        class="absolute"
        :style="iconStyle(entry.id)"
      >
        <button
          type="button"
          :aria-label="entry.aria ?? entry.label"
          class="group flex flex-col touch-none select-none items-center gap-1 rounded-lg p-1 text-white focus-visible:bg-white/25 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
          :class="drag?.active && drag.id === entry.id ? 'bg-white/25 opacity-90' : ''"
          :style="{ width: `${DESKTOP_CELL.width - 4}px`, height: `${DESKTOP_CELL.height - 4}px` }"
          v-bind="entry.menu ? handlers(entry.menu) : {}"
          @pointerdown="onDown($event, entry.id)"
          @pointermove="onMove"
          @pointerup="onUp"
          @pointercancel="drag = null"
          @click="onClick(entry.id)"
        >
          <span class="relative h-12 w-12 flex items-center justify-center rounded-xl shadow-lg ring-2 ring-white/40" :class="entry.tile">
            <PcAppIcon :icon="entry.icon" class="h-8 w-8" />
            <span
              v-if="entry.fresh"
              class="absolute bottom-0 rounded-full bg-emerald-600 px-1 text-[9px] font-bold leading-3 ring-1 ring-white"
              aria-hidden="true"
            >
              {{ entry.fresh }}
            </span>
            <span
              v-if="entry.badge"
              class="absolute min-w-5 rounded-full bg-red-600 px-1 text-center text-[11px] font-bold leading-5 ring-2 ring-white -right-2 -top-2"
            >
              {{ entry.badge }}
            </span>
          </span>
          <span class="[text-shadow:0_1px_2px_rgb(0_0_0/0.9)] line-clamp-2 text-center text-xs font-semibold leading-tight">
            {{ entry.label }}
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
