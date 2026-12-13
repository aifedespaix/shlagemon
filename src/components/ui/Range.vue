<script setup lang="ts">
/**
 * Curseur unique du jeu (boutique, bourse, casino, audio, lecteur…).
 * Style dans styles/ui-range.css : clair/sombre, poignée tactile ≥ 24 px,
 * focus visible, clavier natif (flèches, Début/Fin, PgUp/PgDn).
 * `bubble` affiche la valeur au-dessus de la poignée pendant le glissement.
 */
const props = withDefaults(defineProps<{
  modelValue: number
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  ariaLabel?: string
  /** Texte lu par les lecteurs d'écran et affiché dans la bulle. */
  format?: (v: number) => string
  bubble?: boolean
  /** Valeurs marquées sous la piste. */
  ticks?: number[]
  /** Couleur du remplissage (CSS), défaut : couleur de marque. */
  accent?: string
  /** Couleur du liseré de la poignée (le fond derrière), si non standard. */
  ring?: string
  /** Piste non remplie (CSS). */
  track?: string
}>(), {
  min: 0,
  max: 100,
  step: 1,
  bubble: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', v: number): void
  (e: 'change', v: number): void
}>()

const dragging = ref(false)
const span = computed(() => Math.max(props.max - props.min, 1e-9))
const pct = computed(() => Math.min(100, Math.max(0, ((props.modelValue - props.min) / span.value) * 100)))
const text = computed(() => props.format
  ? props.format(props.modelValue)
  : String(props.modelValue))
const style = computed(() => ({
  '--fill': `${pct.value}%`,
  ...(props.accent
    ? { '--range-accent': props.accent }
    : {}),
  ...(props.ring
    ? { '--range-ring': props.ring }
    : {}),
  ...(props.track
    ? { '--range-track': props.track }
    : {}),
}))
function onInput(e: Event) {
  emit('update:modelValue', Number((e.target as HTMLInputElement).value))
}
function onChange(e: Event) {
  emit('change', Number((e.target as HTMLInputElement).value))
}
</script>

<template>
  <div class="relative min-w-0 w-full">
    <input
      class="ui-range"
      type="range"
      :min="min"
      :max="max"
      :step="step"
      :value="modelValue"
      :disabled="disabled"
      :aria-label="ariaLabel"
      :aria-valuetext="text"
      :style="style"
      @input="onInput"
      @change="onChange"
      @pointerdown="dragging = true"
      @pointerup="dragging = false"
      @pointercancel="dragging = false"
      @blur="dragging = false"
    >
    <span
      v-if="bubble"
      class="pointer-events-none absolute top-0 rounded-md bg-gray-900 px-2 py-0.5 text-xs text-white font-semibold tabular-nums transition-opacity duration-100 -translate-x-1/2 -translate-y-1/2 dark:bg-gray-100 dark:text-gray-900"
      :class="dragging ? 'opacity-100' : 'opacity-0'"
      :style="{ left: `calc(${pct}% + ${(0.5 - pct / 100) * 28}px)` }"
      aria-hidden="true"
    >
      {{ text }}
    </span>
    <div v-if="ticks?.length" class="pointer-events-none relative mx-[14px] h-1.5" aria-hidden="true">
      <span
        v-for="tk in ticks"
        :key="tk"
        class="absolute top-0 h-1.5 w-px bg-gray-400 dark:bg-gray-500"
        :style="{ left: `${((tk - min) / span) * 100}%` }"
      />
    </div>
  </div>
</template>
