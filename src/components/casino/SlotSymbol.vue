<script setup lang="ts">
import type { SlotSymbol } from '~/utils/casino/slots'

/** Symbole de rouleau dessiné à plat (aucune dépendance aux emojis de l'appareil). */
defineProps<{ symbol: SlotSymbol }>()
</script>

<template>
  <svg viewBox="0 0 48 48" class="h-full w-full" aria-hidden="true" focusable="false">
    <!-- Chope -->
    <g v-if="symbol === 'beer'">
      <path d="M31 17h4a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-4" fill="none" stroke="#9a6414" stroke-width="3.5" />
      <rect x="9" y="14" width="22" height="27" rx="3" fill="#f2a516" />
      <rect x="9" y="30" width="22" height="11" rx="3" fill="#d98a0a" />
      <rect x="13" y="19" width="3" height="16" rx="1.5" fill="#fff" opacity=".4" />
      <path d="M8 15a5 5 0 0 1 5-7 5 5 0 0 1 8-1 5 5 0 0 1 8 2 4 4 0 0 1 3 6z" fill="#fff8e1" />
    </g>
    <!-- Papier toilette -->
    <g v-else-if="symbol === 'paper'">
      <rect x="9" y="12" width="26" height="26" rx="4" fill="#eef1f5" stroke="#7b8794" stroke-width="2.2" />
      <ellipse cx="22" cy="25" rx="5" ry="6" fill="#b08968" />
      <path d="M30 36c4 0 3 6 8 6" fill="none" stroke="#7b8794" stroke-width="6.5" stroke-linecap="round" />
      <path d="M30 36c4 0 3 6 8 6" fill="none" stroke="#eef1f5" stroke-width="4" stroke-linecap="round" />
      <path d="M13 17h18M13 33h18" stroke="#c4ccd6" stroke-width="1.4" />
    </g>
    <!-- Grenouille -->
    <g v-else-if="symbol === 'frog'">
      <circle cx="14" cy="15" r="6.5" fill="#3ea35a" />
      <circle cx="34" cy="15" r="6.5" fill="#3ea35a" />
      <ellipse cx="24" cy="29" rx="18" ry="13" fill="#4cc06a" />
      <circle cx="14" cy="15" r="3.6" fill="#fff" />
      <circle cx="34" cy="15" r="3.6" fill="#fff" />
      <circle cx="14.8" cy="15.4" r="1.9" fill="#1c1c1c" />
      <circle cx="33.2" cy="15.4" r="1.9" fill="#1c1c1c" />
      <path d="M12 31q12 9 24 0" fill="none" stroke="#1d6b36" stroke-width="2.6" stroke-linecap="round" />
      <circle cx="19" cy="25" r="1.1" fill="#1d6b36" />
      <circle cx="29" cy="25" r="1.1" fill="#1d6b36" />
    </g>
    <!-- Caca -->
    <g v-else-if="symbol === 'poop'">
      <ellipse cx="24" cy="38" rx="15" ry="6.5" fill="#8a5a36" />
      <ellipse cx="24" cy="28" rx="11.5" ry="6" fill="#9c6840" />
      <ellipse cx="24" cy="19" rx="7.5" ry="5.5" fill="#ac7549" />
      <path d="M24 8c4 2 2 5 3 7-3-1-6-1-6-3s3-2 3-4z" fill="#ac7549" />
      <circle cx="20" cy="31" r="2" fill="#fff" /><circle cx="28" cy="31" r="2" fill="#fff" />
      <circle cx="20.4" cy="31.3" r="1" fill="#1c1c1c" /><circle cx="27.6" cy="31.3" r="1" fill="#1c1c1c" />
      <path d="M20 36q4 3 8 0" fill="none" stroke="#4a2c14" stroke-width="1.8" stroke-linecap="round" />
    </g>
    <!-- Diamant -->
    <g v-else-if="symbol === 'diamond'">
      <path d="M14 10h20l9 11-19 20L5 21z" fill="#3fc3ee" />
      <path d="M5 21h38L24 41z" fill="#1d9bd1" />
      <path d="M14 10l-4 11h12l2-11zM34 10l4 11H26l-2-11z" fill="#8fe2fb" opacity=".85" />
      <path d="M22 21 24 10 26 21z" fill="#c5f1ff" />
    </g>
    <!-- Sept -->
    <g v-else>
      <rect x="6" y="6" width="36" height="36" rx="8" fill="#e5334a" />
      <path d="M14 14h20v5L23 36h-7l10-16H14z" fill="#fff" />
    </g>
  </svg>
</template>
