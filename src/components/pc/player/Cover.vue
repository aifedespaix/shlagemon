<script setup lang="ts">
/**
 * Flat cover of an artist, an album or a playlist: a colour taken from its
 * name and an icon.
 */
const props = withDefaults(defineProps<{
  seed: string
  icon: string
  size?: number
  round?: boolean
}>(), { size: 48, round: false })

const hue = computed(() => {
  let h = 0
  for (const ch of props.seed)
    h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
})
</script>

<template>
  <span
    class="flex shrink-0 items-center justify-center text-white/80"
    :class="round ? 'rounded-full' : 'rounded-md'"
    :style="{ width: `${size}px`, height: `${size}px`, background: `hsl(${hue} 32% 26%)` }"
    aria-hidden="true"
  >
    <span :class="icon" :style="{ width: `${size * 0.5}px`, height: `${size * 0.5}px` }" />
  </span>
</template>
