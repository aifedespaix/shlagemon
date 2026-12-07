<script setup lang="ts">
import SettingsToggle from './SettingsToggle.vue'

/**
 * Switch + volume slider for one audio channel. Volume is a 0..1 ratio.
 */
const props = defineProps<{
  enabled: boolean
  volume: number
  label: string
  description: string
  sliderLabel: string
}>()

const emit = defineEmits<{
  (e: 'update:enabled', value: boolean): void
  (e: 'update:volume', value: number): void
  /** Fired once when the user releases the slider (to play a preview). */
  (e: 'commit'): void
}>()

const percent = computed(() => Math.round(props.volume * 100))

function onInput(event: Event) {
  emit('update:volume', Number((event.target as HTMLInputElement).value) / 100)
}
</script>

<template>
  <div class="flex flex-col">
    <SettingsToggle
      :model-value="props.enabled"
      :label="props.label"
      :description="props.description"
      @update:model-value="emit('update:enabled', $event)"
    />
    <div class="flex items-center gap-3 px-3 pb-2" :class="props.enabled ? '' : 'opacity-40'">
      <div class="i-carbon-volume-down shrink-0 text-lg text-gray-500" aria-hidden="true" />
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        :value="percent"
        :disabled="!props.enabled"
        :aria-label="props.sliderLabel"
        :aria-valuetext="`${percent} %`"
        class="settings-range h-11 min-w-0 flex-1 cursor-pointer disabled:cursor-not-allowed"
        :style="{ '--fill': `${percent}%` }"
        @input="onInput"
        @change="emit('commit')"
      >
      <div class="i-carbon-volume-up shrink-0 text-lg text-gray-500" aria-hidden="true" />
      <span class="w-12 text-right text-sm font-medium tabular-nums">{{ percent }} %</span>
    </div>
  </div>
</template>

<style scoped>
.settings-range {
  appearance: none;
  background: transparent;
  outline: none;
}
.settings-range::-webkit-slider-runnable-track {
  height: 6px;
  border-radius: 9999px;
  background: linear-gradient(to right, rgb(var(--brand-solid)) var(--fill), rgb(156 163 175 / 0.4) var(--fill));
}
.settings-range::-moz-range-track {
  height: 6px;
  border-radius: 9999px;
  background: linear-gradient(to right, rgb(var(--brand-solid)) var(--fill), rgb(156 163 175 / 0.4) var(--fill));
}
.settings-range::-webkit-slider-thumb {
  appearance: none;
  width: 24px;
  height: 24px;
  margin-top: -9px;
  border-radius: 9999px;
  background: #fff;
  border: 2px solid rgb(var(--brand-solid));
}
.settings-range::-moz-range-thumb {
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  background: #fff;
  border: 2px solid rgb(var(--brand-solid));
}
.settings-range:focus-visible::-webkit-slider-thumb {
  box-shadow: 0 0 0 3px rgb(var(--brand-solid) / 0.4);
}
.settings-range:focus-visible::-moz-range-thumb {
  box-shadow: 0 0 0 3px rgb(var(--brand-solid) / 0.4);
}
</style>
