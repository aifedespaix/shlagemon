<script setup lang="ts">
/**
 * Window of the fake PC. On a wide screen it floats over the desktop and
 * moves by its title bar; on a narrow one it fills the screen above the
 * taskbar. The parent keeps its place and its stacking order.
 */
const props = defineProps<{
  title: string
  icon: string
  /** Fills the desktop: narrow screens, or maximized by the player. */
  fill: boolean
  /** Top-left corner in pixels, when the window floats. */
  x: number
  y: number
  width: number
  height: number
  z: number
  active: boolean
  /** No title bar: the app draws its own (full-screen games on a narrow screen). */
  bare?: boolean
  /** Fills the desktop, chosen by the player (big button or double click on the title). */
  maximized?: boolean
}>()

const emit = defineEmits<{
  close: []
  minimize: []
  focus: []
  move: [x: number, y: number]
  /** The player dragged an edge: new corner and size. */
  resize: [rect: { x: number, y: number, width: number, height: number }]
  maximize: []
  /** The app inside names its window (the open file). */
  title: [title: string]
  dirty: [dirty: boolean]
  /** The app inside asks to be consulted before the window closes. */
  guard: [check: () => boolean | Promise<boolean>]
}>()

const { t } = useI18n()

/** Lets the app inside close its own window (back button of the games). */
provide('pcWindow', {
  close: () => emit('close'),
  setTitle: (title: string) => emit('title', title),
  setDirty: (dirty: boolean) => emit('dirty', dirty),
  beforeClose: (check: () => boolean | Promise<boolean>) => emit('guard', check),
})

/** Smallest size the player can give a window. */
const MIN_WIDTH = 300
const MIN_HEIGHT = 200

/** Whether the window covers the whole desktop. */
const full = computed(() => props.fill || !!props.maximized)

/** Pointer offset inside the window while it is dragged. */
let grab: { dx: number, dy: number, id: number } | null = null

function onPointerDown(event: PointerEvent) {
  emit('focus')
  if (full.value || event.button !== 0)
    return
  if ((event.target as HTMLElement).closest('button'))
    return
  grab = { dx: event.clientX - props.x, dy: event.clientY - props.y, id: event.pointerId }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}

function onPointerMove(event: PointerEvent) {
  if (!grab || grab.id !== event.pointerId)
    return
  emit('move', event.clientX - grab.dx, event.clientY - grab.dy)
}

function onPointerUp(event: PointerEvent) {
  if (grab?.id === event.pointerId)
    grab = null
}

/* ---------- Resize ---------- */

type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
const edges: { edge: Edge, cls: string }[] = [
  { edge: 'n', cls: 'inset-x-2 top-0 h-2 cursor-ns-resize' },
  { edge: 's', cls: 'inset-x-2 bottom-0 h-2 cursor-ns-resize' },
  { edge: 'e', cls: 'inset-y-2 right-0 w-2 cursor-ew-resize' },
  { edge: 'w', cls: 'inset-y-2 left-0 w-2 cursor-ew-resize' },
  { edge: 'ne', cls: 'right-0 top-0 h-4 w-4 cursor-nesw-resize' },
  { edge: 'nw', cls: 'left-0 top-0 h-4 w-4 cursor-nwse-resize' },
  { edge: 'se', cls: 'bottom-0 right-0 h-4 w-4 cursor-nwse-resize' },
  { edge: 'sw', cls: 'bottom-0 left-0 h-4 w-4 cursor-nesw-resize' },
]
let sizing: { edge: Edge, px: number, py: number, x: number, y: number, w: number, h: number, id: number } | null = null

function onResizeDown(event: PointerEvent, edge: Edge) {
  if (event.button !== 0)
    return
  emit('focus')
  sizing = {
    edge,
    px: event.clientX,
    py: event.clientY,
    x: props.x,
    y: props.y,
    w: props.width,
    h: props.height,
    id: event.pointerId,
  }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  event.stopPropagation()
}

function onResizeMove(event: PointerEvent) {
  if (!sizing || sizing.id !== event.pointerId)
    return
  const dx = event.clientX - sizing.px
  const dy = event.clientY - sizing.py
  let { x, y, w, h } = sizing
  if (sizing.edge.includes('e'))
    w = Math.max(MIN_WIDTH, sizing.w + dx)
  if (sizing.edge.includes('s'))
    h = Math.max(MIN_HEIGHT, sizing.h + dy)
  if (sizing.edge.includes('w')) {
    w = Math.max(MIN_WIDTH, sizing.w - dx)
    x = sizing.x + sizing.w - w
  }
  if (sizing.edge.includes('n')) {
    h = Math.max(MIN_HEIGHT, sizing.h - dy)
    y = sizing.y + sizing.h - h
  }
  emit('resize', { x, y, width: w, height: h })
}

function onResizeUp(event: PointerEvent) {
  if (sizing?.id === event.pointerId)
    sizing = null
}

const style = computed(() => full.value
  ? { zIndex: props.z }
  : {
      zIndex: props.z,
      transform: `translate(${props.x}px, ${props.y}px)`,
      width: `${props.width}px`,
      height: `${props.height}px`,
    })
</script>

<template>
  <section
    class="absolute flex flex-col overflow-hidden border shadow-2xl"
    :class="[
      full ? 'inset-0 rounded-none' : 'left-0 top-0 rounded-lg',
      active ? 'border-blue-500/80' : 'border-gray-400/70 dark:border-gray-600',
    ]"
    :style="style"
    role="dialog"
    :aria-label="title"
    @pointerdown.capture="emit('focus')"
  >
    <header
      v-if="!bare"
      class="flex shrink-0 select-none items-center gap-2 py-1 pl-2 pr-1 text-white"
      :class="[
        active ? 'bg-gradient-to-r from-blue-700 to-sky-500' : 'bg-gradient-to-r from-gray-500 to-gray-400 dark:from-gray-700 dark:to-gray-600',
        full ? '' : 'cursor-move touch-none',
      ]"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @dblclick="!fill && emit('maximize')"
    >
      <PcAppIcon :icon="icon" class="h-4 w-4 shrink-0" />
      <h2 class="min-w-0 flex-1 truncate text-sm font-bold">
        {{ title }}
      </h2>
      <button
        type="button"
        class="h-7 w-7 flex items-center justify-center rounded hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
        :aria-label="t('components.pc.Window.minimize')"
        @click="emit('minimize')"
      >
        <span class="i-carbon:subtract h-4 w-4" aria-hidden="true" />
      </button>
      <button
        v-if="!fill"
        type="button"
        class="h-7 w-7 flex items-center justify-center rounded hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"
        :aria-label="maximized ? t('components.pc.Window.restore') : t('components.pc.Window.maximize')"
        @click="emit('maximize')"
      >
        <span :class="maximized ? 'i-carbon:minimize' : 'i-carbon:maximize'" class="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="h-7 w-7 flex items-center justify-center rounded hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-white"
        :aria-label="t('components.pc.Window.close')"
        @click="emit('close')"
      >
        <span class="i-carbon:close h-4 w-4" aria-hidden="true" />
      </button>
    </header>
    <div class="min-h-0 flex flex-1 flex-col">
      <slot />
    </div>
    <template v-if="!full">
      <span
        v-for="h in edges"
        :key="h.edge"
        class="absolute z-10 touch-none"
        :class="h.cls"
        aria-hidden="true"
        @pointerdown="onResizeDown($event, h.edge)"
        @pointermove="onResizeMove"
        @pointerup="onResizeUp"
        @pointercancel="onResizeUp"
      />
    </template>
  </section>
</template>
