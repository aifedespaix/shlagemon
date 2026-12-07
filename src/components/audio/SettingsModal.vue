<script setup lang="ts">
import AudioSection from '../settings/AudioSection.vue'

/**
 * Quick audio panel opened from the header. Bottom sheet on mobile (close
 * button and "Terminé" within thumb reach, swipe down to dismiss), compact
 * centred dialog on desktop. Content is shared with Settings > Audio.
 */
const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const { t } = useI18n()
const uid = useId()

const show = computed<boolean>({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

// Swipe down on the handle / header to dismiss.
const dragY = ref(0)
const dragging = ref(false)
let startY = 0

function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse')
    return
  dragging.value = true
  startY = event.clientY
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function onPointerMove(event: PointerEvent) {
  if (dragging.value)
    dragY.value = Math.max(0, event.clientY - startY)
}
function onPointerEnd() {
  if (!dragging.value)
    return
  dragging.value = false
  const close = dragY.value > 90
  dragY.value = 0
  if (close)
    show.value = false
}
watch(show, () => {
  dragY.value = 0
  dragging.value = false
})
</script>

<template>
  <UiModal
    v-model="show"
    :aria-labelledby="`${uid}-title`"
    class="audio-dialog"
    content-padding="none"
    no-close-button
  >
    <div
      class="audio-sheet flex flex-col"
      :class="dragging ? '' : 'transition-transform duration-200'"
      :style="{ transform: dragY ? `translateY(${dragY}px)` : undefined }"
    >
      <div
        class="touch-none select-none sm:cursor-default"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerEnd"
        @pointercancel="onPointerEnd"
      >
        <div class="flex justify-center pt-2 sm:hidden" :title="t('components.audio.SettingsModal.handle')" aria-hidden="true">
          <span class="h-1 w-10 rounded-full bg-gray-300 dark:bg-white/20" />
        </div>
        <div class="flex items-center justify-between gap-2 px-4 pb-1 pt-2 sm:pt-4">
          <h2 :id="`${uid}-title`" class="flex items-center gap-2 text-lg font-bold">
            <span class="i-carbon-volume-up text-xl text-brand-ink" aria-hidden="true" />
            {{ t('components.audio.SettingsModal.title') }}
          </h2>
          <button
            type="button"
            class="h-11 w-11 flex items-center justify-center rounded-xl text-xl outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-white/10 dark:focus-visible:ring-brand-300"
            :aria-label="t('components.audio.SettingsModal.close')"
            @pointerdown.stop
            @click="show = false"
          >
            <span class="i-carbon-close" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-2">
        <AudioSection />
      </div>

      <div class="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pb-4 pt-2">
        <button
          type="button"
          class="h-12 w-full rounded-xl bg-brand text-brand-on font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-500 hover:brightness-110 dark:focus-visible:ring-brand-300 dark:focus-visible:ring-offset-gray-900"
          @click="show = false"
        >
          {{ t('components.audio.SettingsModal.done') }}
        </button>
      </div>
    </div>
  </UiModal>
</template>

<style>
/* Mobile : feuille ancrée en bas. ≥ 640 px : modale centrée compacte. */
.audio-dialog {
  max-width: none !important;
  width: 100% !important;
  min-height: 0 !important;
  max-height: 92dvh !important;
  margin: auto 0 0 0 !important;
  animation: audio-sheet-in 0.25s ease forwards !important;
}
.audio-dialog.closing {
  animation: audio-sheet-out 0.2s ease forwards !important;
}
.audio-dialog .modal-content {
  height: auto !important;
  max-height: 92dvh;
  border-radius: 1.5rem 1.5rem 0 0 !important;
  box-shadow: none !important;
}
.audio-dialog .audio-sheet {
  max-height: 92dvh;
}
@media (min-width: 640px) {
  .audio-dialog {
    max-width: 26rem !important;
    margin: auto !important;
    animation: fade-in 0.2s ease forwards !important;
  }
  .audio-dialog.closing {
    animation: fade-out 0.2s ease forwards !important;
  }
  .audio-dialog .modal-content {
    border-radius: 1.25rem !important;
  }
}
@keyframes audio-sheet-in {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}
@keyframes audio-sheet-out {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(100%);
  }
}
</style>
