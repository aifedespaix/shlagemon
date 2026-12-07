<script setup lang="ts" generic="T extends string | number">
/**
 * Segmented selector exposed as a radio group, with roving focus and arrow keys.
 */
const props = defineProps<{
  modelValue: T
  options: readonly { label: string, value: T }[]
  label: string
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: T): void }>()

const buttons = ref<HTMLButtonElement[]>([])

function move(index: number, delta: number) {
  const next = (index + delta + props.options.length) % props.options.length
  emit('update:modelValue', props.options[next].value)
  nextTick(() => buttons.value[next]?.focus())
}
</script>

<template>
  <div
    role="radiogroup"
    :aria-label="props.label"
    class="inline-flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-white/10"
  >
    <button
      v-for="(opt, i) in props.options"
      :key="String(opt.value)"
      ref="buttons"
      type="button"
      role="radio"
      :aria-checked="opt.value === props.modelValue"
      :tabindex="opt.value === props.modelValue ? 0 : -1"
      class="min-h-11 min-w-16 rounded-lg px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-teal-500 dark:focus-visible:ring-teal-300"
      :class="opt.value === props.modelValue
        ? 'bg-white text-teal-700 shadow-sm dark:bg-gray-700 dark:text-teal-300'
        : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'"
      @click="emit('update:modelValue', opt.value)"
      @keydown.right.prevent="move(i, 1)"
      @keydown.down.prevent="move(i, 1)"
      @keydown.left.prevent="move(i, -1)"
      @keydown.up.prevent="move(i, -1)"
    >
      {{ opt.label }}
    </button>
  </div>
</template>
