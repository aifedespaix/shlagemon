<script setup lang="ts" generic="T extends string">
/**
 * Switch between the two tools of a PC game (dig or flag…): any touch swaps
 * them, and each half says which gesture uses it. The game handles the other
 * gesture (long press, right-click) itself.
 */
const props = defineProps<{
  modelValue: T
  /** The two tools; `color` is the background of the selected one (default: blue). */
  options: readonly [ModeOption<T>, ModeOption<T>]
  /** Spoken name: the current tool and what touching the switch does. */
  label: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

interface ModeOption<V> {
  value: V
  label: string
  icon: string
  color?: string
}

const { t } = useI18n()
const sfx = usePcSfx()
/** Finger or mouse: the switch names the matching gestures. */
const touch = useMediaQuery('(pointer: coarse)')

function gesture(value: T) {
  return t(`components.pc.game.ModeToggle.${touch.value ? 'touch' : 'mouse'}.${value === props.modelValue
    ? 'primary'
    : 'secondary'}`)
}

function toggle() {
  sfx.play('pcClick')
  emit('update:modelValue', props.options[props.options[0].value === props.modelValue
    ? 1
    : 0].value)
}
</script>

<template>
  <button
    type="button"
    class="grid grid-cols-2 w-full gap-1 border-2 border-gray-300 rounded-xl bg-white p-1 dark:border-gray-600 dark:bg-gray-700 focus-visible:outline-2 focus-visible:outline-blue-500"
    :aria-label="label"
    @click="toggle"
  >
    <span
      v-for="option in options"
      :key="option.value"
      class="h-11 flex items-center justify-center gap-2 rounded-lg transition-colors"
      :class="option.value === modelValue
        ? [option.color ?? 'bg-blue-700', 'text-white']
        : 'text-gray-700 dark:text-gray-200'"
    >
      <span :class="option.icon" class="h-5 w-5 shrink-0" aria-hidden="true" />
      <span class="flex flex-col items-start leading-tight">
        <span class="text-sm font-bold">{{ option.label }}</span>
        <span class="text-[11px]">{{ gesture(option.value) }}</span>
      </span>
    </span>
  </button>
</template>
