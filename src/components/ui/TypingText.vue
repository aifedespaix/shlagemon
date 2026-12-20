<script setup lang="ts">
import { TYPING_SFX_MIN_INTERVAL_MS, visibleChars } from '~/utils/typing'

const props = withDefaults(defineProps<{ text: string, speed?: number }>(), {
  speed: 15,
})

const emit = defineEmits<{
  (e: 'finished'): void
}>()

const audio = useAudioStore()

const display = ref('')
let frame: number | undefined
let fallbackTimer: ReturnType<typeof setTimeout> | undefined

function now() {
  return typeof performance !== 'undefined'
    ? performance.now()
    : Date.now()
}

function cancel() {
  if (frame !== undefined && typeof cancelAnimationFrame === 'function')
    cancelAnimationFrame(frame)
  if (fallbackTimer !== undefined)
    clearTimeout(fallbackTimer)
  frame = undefined
  fallbackTimer = undefined
}

function schedule(cb: () => void) {
  if (typeof requestAnimationFrame === 'function')
    frame = requestAnimationFrame(cb)
  else
    fallbackTimer = setTimeout(cb, 16)
}

function start() {
  cancel()
  display.value = ''
  const text = props.text
  if (!text)
    return emit('finished')

  const startedAt = now()
  let shown = 0
  let lastSfx = Number.NEGATIVE_INFINITY

  function tick() {
    const t = now()
    const count = visibleChars(t - startedAt, props.speed, text.length)
    if (count !== shown) {
      const added = text.slice(shown, count)
      shown = count
      display.value = text.slice(0, count)
      // One sound per frame at most, spaced out, never for blanks only.
      if (added.trim() && t - lastSfx >= TYPING_SFX_MIN_INTERVAL_MS) {
        lastSfx = t
        audio.playTypingSfx()
      }
    }
    if (shown < text.length)
      schedule(tick)
    else
      emit('finished')
  }
  tick()
}

watch(() => props.text, start, { immediate: true })

onUnmounted(cancel)
</script>

<template>
  <span class="whitespace-pre-line">{{ display }}</span>
</template>
