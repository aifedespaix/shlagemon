<script setup lang="ts">
/** Barre plate de progression (0–1) des fiches Shlagémon. */
withDefaults(defineProps<{
  ratio: number
  /** Classe de couleur du remplissage (ex. `bg-violet-500`). */
  color?: string
  small?: boolean
  label: string
  now?: number
  max?: number
}>(), { color: 'bg-brand', small: false })
</script>

<template>
  <div
    class="bar"
    :class="small ? 'bar-sm' : ''"
    role="progressbar"
    :aria-valuenow="now ?? Math.round(ratio * 100)"
    aria-valuemin="0"
    :aria-valuemax="max ?? 100"
    :aria-label="label"
  >
    <div class="bar-fill" :class="color" :style="{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }" />
  </div>
</template>

<style scoped>
.bar {
  height: 0.625rem;
  overflow: hidden;
  border-radius: 999px;
  background: rgb(0 0 0 / 0.1);
}
.dark .bar {
  background: rgb(255 255 255 / 0.12);
}
.bar-sm {
  height: 0.5rem;
}
.bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.3s ease;
}
@media (prefers-reduced-motion: reduce) {
  .bar-fill {
    transition: none;
  }
}
</style>
