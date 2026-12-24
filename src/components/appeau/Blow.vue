<script setup lang="ts">
import { HAPTIC, vibrate } from '~/utils/haptics'

/**
 * Essayer un sifflet : on maintient pour prendre son souffle et on relâche dans
 * la zone verte. Ne sert à rien, sinon à faire du bruit.
 */
const emit = defineEmits<{ (e: 'blown', result: 'short' | 'good' | 'long'): void }>()
const { t } = useI18n()

/** Durée pour remplir la jauge, et bornes de la zone verte. */
const FULL_MS = 1300
const GOOD: [number, number] = [0.5, 0.82]

const breath = ref(0)
let start: number | null = null
let frame = 0

function stop() {
  cancelAnimationFrame(frame)
  start = null
}

function tick(now: number) {
  if (start === null)
    return
  breath.value = Math.min(1, (now - start) / FULL_MS)
  if (breath.value >= 1)
    release()
  else
    frame = requestAnimationFrame(tick)
}

function press() {
  if (start !== null)
    return
  breath.value = 0
  start = performance.now()
  frame = requestAnimationFrame(tick)
}

function release() {
  if (start === null)
    return
  const value = Math.min(1, (performance.now() - start) / FULL_MS)
  stop()
  breath.value = value
  vibrate(HAPTIC.tick)
  emit('blown', value < GOOD[0]
    ? 'short'
    : value > GOOD[1]
      ? 'long'
      : 'good')
}

function cancel() {
  stop()
  breath.value = 0
}

onBeforeUnmount(stop)
</script>

<template>
  <button
    type="button"
    class="blow relative min-h-12 w-full cursor-pointer select-none overflow-hidden border border-gray-500/40 rounded-lg bg-gray-500/10 px-3"
    :aria-describedby="undefined"
    @pointerdown="press"
    @pointerup="release"
    @pointerleave="release"
    @pointercancel="cancel"
    @keydown.space.enter.prevent="press"
    @keyup.space.enter.prevent="release"
    @contextmenu.prevent
  >
    <span class="absolute inset-y-0 bg-emerald-500/30" :style="{ left: `${GOOD[0] * 100}%`, width: `${(GOOD[1] - GOOD[0]) * 100}%` }" aria-hidden="true" />
    <span class="absolute bottom-0 left-0 h-1.5 bg-amber-500" :style="{ width: `${breath * 100}%` }" aria-hidden="true" />
    <span class="relative flex flex-col items-center leading-tight">
      <b class="text-sm">{{ t('components.panel.Palombiere.blow') }}</b>
      <span class="text-11px op-70">{{ t('components.panel.Palombiere.blowHint') }}</span>
    </span>
  </button>
</template>

<style scoped>
.blow {
  color: inherit;
  touch-action: none;
  -webkit-touch-callout: none;
}
</style>
