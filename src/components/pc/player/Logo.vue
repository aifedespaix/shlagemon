<script setup lang="ts">
/**
 * Logo of Splotireichy: a green disc, three sound arcs that went wrong (one
 * is a sausage) and an umlaut nobody asked for. The name is written beside it.
 */
withDefaults(defineProps<{
  size?: number
  wordmark?: boolean
}>(), {
  size: 28,
  wordmark: false,
})
</script>

<template>
  <span class="inline-flex items-center gap-2">
    <svg :width="size" :height="size" viewBox="0 0 100 100" aria-hidden="true" class="shrink-0">
      <circle cx="35" cy="14" r="5.5" fill="#2be06a" />
      <circle cx="65" cy="14" r="5.5" fill="#2be06a" />
      <circle cx="50" cy="57" r="38" fill="#2be06a" />
      <path d="M27 42 Q52 31 76 44" fill="none" stroke="#06140b" stroke-width="5" stroke-linecap="round" />
      <path d="M24 56 C38 46 52 66 78 54" fill="none" stroke="#06140b" stroke-width="5.5" stroke-linecap="round" />
      <path d="M31 71 Q50 59 74 73" fill="none" stroke="#06140b" stroke-width="10" stroke-linecap="round" />
      <path d="M31 71 Q50 59 74 73" fill="none" stroke="#2be06a" stroke-width="10" stroke-dasharray="1.4 6.2" stroke-dashoffset="3" />
    </svg>
    <span v-if="wordmark" class="text-lg text-[#f3f6f4] font-extrabold leading-none -tracking-[0.04em]">Splotireichy</span>
  </span>
</template>
