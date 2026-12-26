<script setup lang="ts">
/** La maladie, dessinée à plat : une spore violette à la sale tête. */
const SPIKES = Array.from({ length: 10 }, (_, i) => ({
  x: 50 + Math.cos(i * Math.PI / 5) * 45,
  y: 50 + Math.sin(i * Math.PI / 5) * 45,
}))
</script>

<template>
  <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <g stroke="#9b30f0" stroke-width="7" stroke-linecap="round">
      <path v-for="(s, i) in SPIKES" :key="i" :d="`M50 50L${s.x} ${s.y}`" />
    </g>
    <circle v-for="(s, i) in SPIKES" :key="i" :cx="s.x" :cy="s.y" r="5" fill="#b83dff" />
    <circle cx="50" cy="50" r="31" fill="#9b30f0" />
    <path d="M27 35l19 8M73 35l-19 8" stroke="#1c0638" stroke-width="5" stroke-linecap="round" />
    <circle cx="39" cy="48" r="5" fill="#fff" />
    <circle cx="61" cy="48" r="5" fill="#fff" />
    <path d="M33 61q17 16 34 0l-7 1-4 6-6-4-6 4-5-6z" fill="#1c0638" />
  </svg>
</template>
