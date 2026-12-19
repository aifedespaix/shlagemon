<script setup lang="ts">
import type { Direction4 } from '~/composables/useDirectionKeys'

const props = withDefaults(defineProps<{
  disabled?: boolean
  /** Maintenir un bouton enfoncé répète le mouvement. */
  repeat?: boolean
  /** Affiche l'indication des touches du clavier. */
  hint?: boolean
  /** Four wide buttons on one line (left, up, down, right): short and easy for thumbs. */
  row?: boolean
}>(), { hint: true })
const emit = defineEmits<{ (e: 'move', dir: Direction4): void }>()
const { t } = useI18n()

const REPEAT_DELAY_MS = 380
const REPEAT_EVERY_MS = 130

const cells: (Direction4 | null)[] = [
  null,
  'up',
  null,
  'left',
  null,
  'right',
  null,
  'down',
  null,
]
const rowCells: Direction4[] = ['left', 'up', 'down', 'right']
const icons: Record<Direction4, string> = {
  up: 'i-carbon:caret-up',
  right: 'i-carbon:caret-right',
  down: 'i-carbon:caret-down',
  left: 'i-carbon:caret-left',
}

let delayTimer: ReturnType<typeof setTimeout> | undefined
let repeatTimer: ReturnType<typeof setInterval> | undefined
function stop() {
  clearTimeout(delayTimer)
  clearInterval(repeatTimer)
  delayTimer = undefined
  repeatTimer = undefined
}
function press(dir: Direction4, event: PointerEvent) {
  if (props.disabled || event.button > 0)
    return
  stop()
  emit('move', dir)
  if (!props.repeat)
    return
  delayTimer = setTimeout(() => {
    repeatTimer = setInterval(() => {
      if (props.disabled)
        stop()
      else
        emit('move', dir)
    }, REPEAT_EVERY_MS)
  }, REPEAT_DELAY_MS)
}
// Entrée ou Espace sur un bouton ayant le focus : pas de pointeur, `detail` vaut 0.
function onClick(dir: Direction4, event: MouseEvent) {
  if (event.detail === 0 && !props.disabled)
    emit('move', dir)
}
watch(() => props.disabled, (d) => {
  if (d)
    stop()
})
onBeforeUnmount(stop)
</script>

<template>
  <div v-if="row" class="w-full" role="group" :aria-label="t('components.pc.DPad.label')">
    <div class="grid grid-cols-4 gap-1.5">
      <button
        v-for="dir in rowCells"
        :key="dir"
        type="button"
        class="dpad-btn h-12 flex items-center justify-center rounded-lg bg-gray-300 text-gray-900 transition-colors active:bg-gray-400 dark:bg-gray-600 hover:bg-gray-200 dark:text-gray-100 dark:active:bg-gray-500 dark:hover:bg-gray-500"
        :class="{ 'opacity-50 pointer-events-none': disabled }"
        :aria-label="t(`components.pc.DPad.dir.${dir}`)"
        :disabled="disabled"
        @pointerdown="press(dir, $event)"
        @pointerup="stop"
        @pointerleave="stop"
        @pointercancel="stop"
        @contextmenu.prevent
        @click="onClick(dir, $event)"
      >
        <span class="h-8 w-8" :class="icons[dir]" aria-hidden="true" />
      </button>
    </div>
  </div>
  <div v-else class="flex flex-col items-center gap-1">
    <div class="grid grid-cols-3 gap-1" role="group" :aria-label="t('components.pc.DPad.label')">
      <template v-for="(dir, i) in cells" :key="i">
        <button
          v-if="dir"
          type="button"
          class="dpad-btn h-11 w-11 flex items-center justify-center rounded-lg bg-gray-300 text-gray-900 transition-colors active:bg-gray-400 dark:bg-gray-600 hover:bg-gray-200 dark:text-gray-100 dark:active:bg-gray-500 dark:hover:bg-gray-500"
          :class="{ 'opacity-50 pointer-events-none': disabled }"
          :aria-label="t(`components.pc.DPad.dir.${dir}`)"
          :disabled="disabled"
          @pointerdown="press(dir, $event)"
          @pointerup="stop"
          @pointerleave="stop"
          @pointercancel="stop"
          @contextmenu.prevent
          @click="onClick(dir, $event)"
        >
          <span class="h-7 w-7" :class="icons[dir]" aria-hidden="true" />
        </button>
        <span v-else class="h-11 w-11" aria-hidden="true" />
      </template>
    </div>
    <p v-if="hint" class="text-xs text-gray-500 dark:text-gray-400">
      {{ t('components.pc.DPad.hint') }}
    </p>
  </div>
</template>

<style scoped>
.dpad-btn {
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.dpad-btn:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: 2px;
}
</style>
