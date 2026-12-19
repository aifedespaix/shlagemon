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
}>()

const emit = defineEmits<{
  close: []
  minimize: []
  focus: []
  move: [x: number, y: number]
}>()

const { t } = useI18n()

/** Lets the app inside close its own window (back button of the games). */
provide('pcWindow', {
  close: () => emit('close'),
})

/** Pointer offset inside the window while it is dragged. */
let grab: { dx: number, dy: number, id: number } | null = null

function onPointerDown(event: PointerEvent) {
  emit('focus')
  if (props.fill || event.button !== 0)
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

const style = computed(() => props.fill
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
      fill ? 'inset-0 rounded-none' : 'left-0 top-0 rounded-lg',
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
        fill ? '' : 'cursor-move touch-none',
      ]"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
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
  </section>
</template>
