<script setup lang="ts">
import { usePcDialogs, usePcWindow } from '~/composables/usePcShell'
import { usePcFilesStore } from '~/stores/pcFiles'
import { blankPixels, decodePixels, encodePixels, PAINT_COLORS, PAINT_HEIGHT, PAINT_WIDTH, pixelsWeight, withExtension } from '~/utils/pcFiles'
import { drawPixels } from '~/utils/pcImage'

/**
 * Paint: a small pixel-art editor (96×64, 16 colours). Drawings are saved in
 * the Images folder as a few hundred bytes, and can be a wallpaper.
 */
const props = defineProps<{
  /** Drawing to edit. */
  file?: string
  /** Folder of a new drawing. */
  parent?: string
}>()

const { t } = useI18n()
const files = usePcFilesStore()
const dialogs = usePcDialogs()
const win = usePcWindow()

type Tool = 'brush' | 'eraser' | 'fill'
const WHITE = 1

const fileId = ref<string | null>(props.file ?? null)
const node = computed(() => fileId.value
  ? files.get(fileId.value)
  : undefined)
const pixels = ref<Uint8Array>(node.value?.pixels
  ? decodePixels(node.value.pixels)
  : blankPixels())
const canvas = ref<HTMLCanvasElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const { width: stageWidth, height: stageHeight } = useElementSize(stage)
/** Biggest 3:2 canvas that fits the free space (whole multiples keep the pixels sharp). */
const canvasStyle = computed(() => {
  const available = Math.max(0, Math.min(stageWidth.value - 16, (stageHeight.value - 16) * (PAINT_WIDTH / PAINT_HEIGHT)))
  const width = available >= PAINT_WIDTH
    ? Math.floor(available / PAINT_WIDTH) * PAINT_WIDTH
    : available
  return { width: `${width}px`, height: `${width * PAINT_HEIGHT / PAINT_WIDTH}px` }
})
const tool = ref<Tool>('brush')
const color = ref(0)
const size = ref(2)
const undoStack = ref<Uint8Array[]>([])
const savedCode = ref(node.value?.pixels ?? encodePixels(blankPixels()))
/** Bumped after each change: the typed array is edited in place, Vue does not watch it. */
const revision = ref(0)
const code = computed(() => {
  void revision.value
  return encodePixels(pixels.value)
})
const dirty = computed(() => code.value !== savedCode.value)

const title = computed(() => node.value?.name ?? t('components.pc.Paint.untitled'))
watchEffect(() => win.setTitle(title.value))
watchEffect(() => win.setDirty(dirty.value))
win.beforeClose(async () => {
  if (!dirty.value)
    return true
  return dialogs.confirm({
    title: t('components.pc.Paint.unsaved.title'),
    text: t('components.pc.Paint.unsaved.text', { name: title.value }),
    confirm: t('components.pc.Paint.unsaved.confirm'),
    danger: true,
  })
})

function paint() {
  revision.value++
  const ctx = canvas.value?.getContext('2d')
  if (ctx)
    drawPixels(ctx, pixels.value)
}
onMounted(paint)

function snapshot() {
  undoStack.value.push(pixels.value.slice())
  if (undoStack.value.length > 20)
    undoStack.value.shift()
}

function undo() {
  const last = undoStack.value.pop()
  if (last) {
    pixels.value = last
    paint()
  }
}

function clear() {
  snapshot()
  pixels.value = blankPixels()
  paint()
}

function plot(x: number, y: number) {
  const value = tool.value === 'eraser'
    ? WHITE
    : color.value
  const half = Math.floor(size.value / 2)
  for (let dy = 0; dy < size.value; dy++) {
    for (let dx = 0; dx < size.value; dx++) {
      const px = x - half + dx
      const py = y - half + dy
      if (px >= 0 && py >= 0 && px < PAINT_WIDTH && py < PAINT_HEIGHT)
        pixels.value[py * PAINT_WIDTH + px] = value
    }
  }
}

/** Bresenham line between two pixels, so a fast stroke has no gaps. */
function line(from: [number, number], to: [number, number]) {
  let [x0, y0] = from
  const [x1, y1] = to
  const dx = Math.abs(x1 - x0)
  const dy = -Math.abs(y1 - y0)
  const sx = x0 < x1
    ? 1
    : -1
  const sy = y0 < y1
    ? 1
    : -1
  let err = dx + dy
  for (;;) {
    plot(x0, y0)
    if (x0 === x1 && y0 === y1)
      break
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      x0 += sx
    }
    if (e2 <= dx) {
      err += dx
      y0 += sy
    }
  }
}

function flood(x: number, y: number) {
  const target = pixels.value[y * PAINT_WIDTH + x]
  if (target === color.value)
    return
  const stack = [
    [x, y],
  ]
  while (stack.length) {
    const [px, py] = stack.pop()!
    if (px < 0 || py < 0 || px >= PAINT_WIDTH || py >= PAINT_HEIGHT || pixels.value[py * PAINT_WIDTH + px] !== target)
      continue
    pixels.value[py * PAINT_WIDTH + px] = color.value
    stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1])
  }
}

function cell(event: PointerEvent): [number, number] {
  const rect = canvas.value!.getBoundingClientRect()
  return [
    Math.min(PAINT_WIDTH - 1, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * PAINT_WIDTH))),
    Math.min(PAINT_HEIGHT - 1, Math.max(0, Math.floor((event.clientY - rect.top) / rect.height * PAINT_HEIGHT))),
  ]
}

let last: [number, number] | null = null

function onDown(event: PointerEvent) {
  if (event.button !== 0)
    return
  event.preventDefault()
  canvas.value!.setPointerCapture(event.pointerId)
  snapshot()
  const at = cell(event)
  if (tool.value === 'fill') {
    flood(...at)
  }
  else {
    last = at
    plot(...at)
  }
  paint()
}

function onMove(event: PointerEvent) {
  if (!last)
    return
  const at = cell(event)
  line(last, at)
  last = at
  paint()
}

function onUp() {
  last = null
}

async function save(as = false) {
  if (fileId.value && !as) {
    if (files.writeImage(fileId.value, code.value)) {
      savedCode.value = code.value
      dialogs.toast(t('components.pc.Paint.saved'))
    }
    else {
      dialogs.toast(t('composables.usePcFileActions.fail.full'))
    }
    return
  }
  const name = await dialogs.ask({
    title: t('components.pc.Paint.saveAs'),
    value: node.value?.name ?? t('components.pc.Paint.defaultName'),
    confirm: t('components.pc.Paint.save'),
  })
  if (!name)
    return
  const made = files.createImage(props.parent && props.parent !== 'trash'
    ? props.parent
    : 'images', withExtension(name, '.png'), code.value)
  if (made.ok) {
    fileId.value = made.id
    savedCode.value = code.value
    dialogs.toast(t('components.pc.Paint.saved'))
  }
  else {
    dialogs.toast(t(`composables.usePcFileActions.fail.${made.reason}`))
  }
}

function onKeydown(event: KeyboardEvent) {
  const mod = event.ctrlKey || event.metaKey
  if (mod && event.key.toLowerCase() === 's') {
    event.preventDefault()
    void save(event.shiftKey)
  }
  else if (mod && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    undo()
  }
}

const tools: { id: Tool, icon: string }[] = [
  { id: 'brush', icon: 'i-carbon:paint-brush' },
  { id: 'eraser', icon: 'i-carbon:erase' },
  { id: 'fill', icon: 'i-carbon:color-palette' },
]
const sizes = [1, 2, 4]
</script>

<template>
  <div class="min-h-0 flex flex-1 flex-col bg-white text-gray-900 dark:bg-gray-800 dark:text-gray-100" tabindex="-1" @keydown="onKeydown">
    <div class="flex flex-wrap items-center gap-1 border-b border-gray-200 p-1.5 dark:border-gray-700">
      <UiButton
        v-for="tl in tools"
        :key="tl.id"
        :variant="tool === tl.id ? 'tonal' : 'ghost'"
        :tone="tool === tl.id ? 'brand' : 'neutral'"
        size="sm"
        native-type="button"
        :aria-pressed="tool === tl.id"
        :aria-label="t(`components.pc.Paint.tools.${tl.id}`)"
        @click="tool = tl.id"
      >
        <span :class="tl.icon" aria-hidden="true" />
        <span class="hidden sm:inline">{{ t(`components.pc.Paint.tools.${tl.id}`) }}</span>
      </UiButton>
      <span class="mx-1 h-5 w-px bg-gray-200 dark:bg-gray-700" aria-hidden="true" />
      <UiButton
        v-for="s in sizes"
        :key="s"
        :variant="size === s ? 'tonal' : 'ghost'"
        :tone="size === s ? 'brand' : 'neutral'"
        size="sm"
        native-type="button"
        :aria-pressed="size === s"
        :aria-label="t('components.pc.Paint.size', { n: s })"
        :disabled="tool === 'fill'"
        @click="size = s"
      >
        {{ s }}
      </UiButton>
      <span class="ml-auto flex items-center gap-1">
        <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" :disabled="!undoStack.length" :aria-label="t('components.pc.Paint.undo')" @click="undo">
          <span class="i-carbon:undo" aria-hidden="true" />
        </UiButton>
        <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" @click="clear">
          {{ t('components.pc.Paint.clear') }}
        </UiButton>
        <UiButton variant="tonal" tone="brand" size="sm" native-type="button" @click="save()">
          <span class="i-carbon:save" aria-hidden="true" />
          {{ t('components.pc.Paint.save') }}
        </UiButton>
      </span>
    </div>

    <div ref="stage" class="min-h-0 flex flex-1 items-center justify-center bg-gray-100 p-2 dark:bg-gray-900">
      <canvas
        ref="canvas"
        :width="PAINT_WIDTH"
        :height="PAINT_HEIGHT"
        class="[image-rendering:pixelated] cursor-crosshair touch-none bg-white shadow"
        :style="canvasStyle"
        :aria-label="t('components.pc.Paint.canvas')"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointercancel="onUp"
      />
    </div>

    <div class="flex items-center gap-2 border-t border-gray-200 p-1.5 dark:border-gray-700">
      <div class="min-w-0 flex flex-1 flex-wrap items-center gap-1">
        <button
          v-for="(c, i) in PAINT_COLORS"
          :key="c"
          type="button"
          class="h-7 w-7 border-2 rounded-md ring-1 ring-gray-300 sm:h-6 sm:w-6 dark:ring-gray-600"
          :class="color === i && tool !== 'eraser' ? 'border-fuchsia-600 scale-110' : 'border-transparent'"
          :style="{ backgroundColor: c }"
          :aria-label="t('components.pc.Paint.color', { n: i + 1 })"
          :aria-pressed="color === i"
          @click="color = i; if (tool === 'eraser') tool = 'brush'"
        />
      </div>
      <span
        class="w-16 shrink-0 whitespace-nowrap text-right text-xs text-gray-500 tabular-nums dark:text-gray-400"
        :title="t('components.pc.Paint.weightHint')"
      >
        {{ t('components.pc.Paint.weight', { n: pixelsWeight(code) }) }}
      </span>
    </div>
  </div>
</template>
