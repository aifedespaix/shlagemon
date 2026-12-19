<script setup lang="ts">
/**
 * Bouton à maintenir appuyé : un simple clic ne fait rien. La jauge se remplit
 * tant qu'on tient (souris, doigt ou barre d'espace), retombe si on lâche.
 */
const props = defineProps<{
  /** Durée du maintien, en millisecondes. */
  duration: number
  disabled?: boolean
}>()

const emit = defineEmits<{
  /** Avancement du maintien, de 0 à 1. */
  progress: [value: number]
  done: []
}>()

const progress = ref(0)
let raf = 0
let startedAt = 0
let finished = false

function tick(now: number) {
  progress.value = Math.min(1, (now - startedAt) / props.duration)
  emit('progress', progress.value)
  if (progress.value >= 1) {
    finished = true
    emit('done')
    return
  }
  raf = requestAnimationFrame(tick)
}

function begin(event?: Event) {
  if (props.disabled || finished || raf)
    return
  event?.preventDefault()
  startedAt = performance.now()
  raf = requestAnimationFrame(tick)
}

function release() {
  if (!raf)
    return
  cancelAnimationFrame(raf)
  raf = 0
  if (!finished) {
    progress.value = 0
    emit('progress', 0)
  }
}

onBeforeUnmount(release)
</script>

<template>
  <button
    type="button"
    class="relative w-full touch-none select-none overflow-hidden border border-[#b3262e] rounded-lg bg-[#26141a] px-4 py-3 text-center text-white font-bold disabled:cursor-not-allowed disabled:opacity-40"
    :disabled="disabled"
    @pointerdown="begin"
    @pointerup="release"
    @pointerleave="release"
    @pointercancel="release"
    @keydown.space="begin"
    @keydown.enter="begin"
    @keyup.space="release"
    @keyup.enter="release"
    @contextmenu.prevent
  >
    <span class="absolute inset-y-0 left-0 bg-[#b3262e]" :class="progress ? '' : 'transition-[width] duration-300'" :style="{ width: `${progress * 100}%` }" aria-hidden="true" />
    <span class="relative"><slot /></span>
  </button>
</template>
