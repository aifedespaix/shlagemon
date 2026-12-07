<script setup lang="ts">
/**
 * Full-width settings row driven by a switch. The whole row is the hit area
 * (>= 44 px) and the switch exposes `role="switch"` for assistive tech.
 */
const props = defineProps<{
  modelValue: boolean
  label: string
  description?: string
  disabled?: boolean
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const uid = useId()
const descId = computed(() => (props.description
  ? `${uid}-desc`
  : undefined))
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="props.modelValue"
    :aria-describedby="descId"
    :disabled="props.disabled"
    class="min-h-14 w-full flex items-center gap-4 rounded-xl px-3 py-2 text-left outline-none transition-colors hover:bg-gray-100 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-teal-500 dark:hover:bg-white/5 dark:focus-visible:ring-teal-300"
    @click="emit('update:modelValue', !props.modelValue)"
  >
    <span class="min-w-0 flex flex-1 flex-col gap-0.5">
      <span class="text-sm font-medium">{{ props.label }}</span>
      <span v-if="props.description" :id="descId" class="text-xs text-gray-500 dark:text-gray-400">
        {{ props.description }}
      </span>
    </span>
    <span
      class="relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200"
      :class="props.modelValue ? 'bg-teal-500 dark:bg-teal-400' : 'bg-gray-300 dark:bg-gray-600'"
      aria-hidden="true"
    >
      <span
        class="absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200"
        :class="props.modelValue ? 'translate-x-5' : 'translate-x-0'"
      />
    </span>
  </button>
</template>
