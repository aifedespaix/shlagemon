<script setup lang="ts">
/** Petits décors de l'île du Village F : sans eux, c'est une pelouse. */
defineProps<{
  kind: 'pine' | 'rock' | 'pot' | 'linen' | 'mast' | 'table'
  /** Mât : fanions hissés, un par village repris. */
  flags?: number
  /** Mât : le dernier fanion monte sous nos yeux. */
  hoist?: boolean
}>()
</script>

<template>
  <svg class="decor" :viewBox="kind === 'linen' ? '0 0 110 56' : kind === 'mast' ? '0 0 60 110' : kind === 'table' ? '0 0 120 76' : '0 0 60 70'" aria-hidden="true">
    <g stroke="#15131c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
      <template v-if="kind === 'pine'">
        <path d="M26 66V50h8v16z" fill="#6b4a2b" />
        <path d="M30 4l13 20h-6l10 15h-7l10 15H10l10-15h-7l10-15h-6z" fill="#3f7d4b" />
      </template>
      <template v-else-if="kind === 'rock'">
        <path d="M6 64l6-20 16-8 14 6 12 22z" fill="#b9b3c4" />
        <path d="M28 36l4 14-10 14" fill="none" />
      </template>
      <template v-else-if="kind === 'pot'">
        <path d="M6 66l20-12M54 66L34 54" stroke="#6b4a2b" stroke-width="7" />
        <path d="M22 62q-3-9 5-14 0 5 4 5 1-6 5-7 5 9 1 16z" fill="#ff9f43" />
        <path d="M10 26h40q2 26-20 26T10 26z" fill="#3f4652" />
        <path d="M6 26h48" stroke-width="5" />
        <path d="M34 24L50 6" stroke="#c6ccd4" stroke-width="4" />
        <path d="M20 18q-5-6 0-10M30 16q5-6 0-10" fill="none" stroke="#fbf9f4" />
      </template>
      <template v-else-if="kind === 'linen'">
        <path d="M8 54V6M102 54V6" stroke="#6b4a2b" stroke-width="5" />
        <path d="M8 10q47 14 94 0" fill="none" />
        <path d="M20 13h16v20H20z" fill="#fbf9f4" />
        <path d="M44 16h20l-3 9-4-3v10H51V22l-4 3z" fill="#e1122f" />
        <path d="M84 15v4q9 5 6 14-3 7-6 7-3 0-6-7-3-9 6-14M84 40l-6 8h12z" fill="#9bc4d8" />
      </template>
      <template v-else-if="kind === 'mast'">
        <path d="M14 106h32" stroke-width="6" />
        <path d="M28 104V6h4v98z" fill="#d8d2c0" />
        <path d="M32 8h24l-6 8 6 8H32z" fill="#6a4fb0" />
        <!-- Un fanion par village, de part et d'autre du mât. -->
        <path
          v-for="i in Math.min(flags ?? 0, 7)"
          :key="i"
          class="flag"
          :class="{ 'flag--up': hoist && flags === i }"
          :d="i % 2 ? `M28 ${15 + i * 11}H8l5 5-5 5h20z` : `M32 ${15 + i * 11}h20l-5 5 5 5H32z`"
          fill="#2fbf71"
        />
      </template>
      <template v-else>
        <path d="M18 72l8-26M102 72l-8-26" stroke-width="5" />
        <path d="M6 38h108v10H6z" fill="#a8713f" />
        <path d="M20 38V24h16v14zM36 28q8 0 8 4t-8 4" fill="#fbf9f4" />
        <path d="M50 38q-2-14 14-14t14 14z" fill="#e9a04e" />
        <path d="M58 27l3 8M66 26l1 9" fill="none" />
        <path d="M88 38V20h12v18z" fill="#c2102c" />
        <path d="M90 20v-5h8v5z" fill="#fbf9f4" />
        <path d="M26 18q-4-5 0-9" fill="none" stroke="#fbf9f4" />
      </template>
    </g>
  </svg>
</template>

<style scoped>
.decor {
  display: block;
  overflow: visible;
}
.flag--up {
  animation: hoist 0.7s cubic-bezier(0.3, 0.8, 0.4, 1) 0.45s both;
}
@keyframes hoist {
  from {
    transform: translateY(60px);
  }
}
:global(html.reduce-motion .decor .flag--up) {
  animation: none;
}
</style>
