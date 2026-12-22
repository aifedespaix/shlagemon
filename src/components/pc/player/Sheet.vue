<script setup lang="ts">
import { useBackdropClick } from '~/composables/useBackdropClick'

/** Menu that rises from the bottom of the player window. */
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const backdrop = useBackdropClick(() => emit('close'))

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.stopPropagation()
    emit('close')
  }
}
onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <div class="absolute inset-0 z-30 flex items-end justify-center bg-black/60" @pointerdown="backdrop.pointerdown" @pointerup="backdrop.pointerup" @click="backdrop.click">
    <div class="max-h-[85%] max-w-md w-full flex flex-col rounded-t-2xl bg-[#232724] pb-2 text-[#f3f6f4]" role="dialog" :aria-label="title">
      <div class="flex items-center gap-2 px-4 pb-1 pt-3">
        <p class="m-0 min-w-0 flex-1 truncate text-sm font-bold">
          {{ title }}
        </p>
        <button type="button" class="h-8 w-8 flex items-center justify-center rounded-full text-[#9aa39d] hover:text-white focus-visible:outline-2 focus-visible:outline-[#2be06a]" :aria-label="t('components.pc.Player.close')" @click="$emit('close')">
          <span class="i-carbon:close h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div class="min-h-0 flex flex-col overflow-y-auto px-2">
        <slot />
      </div>
    </div>
  </div>
</template>
