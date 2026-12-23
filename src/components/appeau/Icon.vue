<script setup lang="ts">
import { appeaux, SPACE_APPEAU } from '~/data/appeaux'

/**
 * Le sifflet de la famille : de plus en plus décoré d'une tranche à l'autre
 * (plume, scotch, éclair de l'anomalie, crocs), en or avec une molette pour le
 * Appeau de l'espace. Décoratif : le nom est toujours écrit à côté.
 */
const props = defineProps<{ index: number }>()

const gold = computed(() => props.index >= SPACE_APPEAU)
const tier = computed(() => Math.min(props.index, appeaux.length - 1))
const color = computed(() => gold.value ? '#dc2626' : appeaux[tier.value].color)
</script>

<template>
  <svg viewBox="0 0 64 64" aria-hidden="true" class="flex-none">
    <path d="M14 26 C6 8 40 2 44 22" fill="none" :stroke="color" stroke-width="3" stroke-linecap="round" />
    <rect x="4" y="30" width="12" height="10" rx="2" fill="#3b2a1d" />
    <rect x="14" y="24" width="30" height="22" rx="7" :fill="gold ? '#f2b01e' : '#a9713f'" />
    <path d="M42 26 L60 18 L60 52 L42 44 Z" :fill="gold ? '#f2b01e' : '#a9713f'" />
    <rect x="57" y="18" width="5" height="34" rx="2" fill="#3b2a1d" />
    <rect x="21" y="24" width="7" height="22" :fill="color" />
    <circle cx="35" cy="31" r="3.5" fill="#1d140d" />
    <g v-if="tier >= 3">
      <path d="M24 47 C16 52 17 60 20 62 C27 59 29 52 27 47 Z" :fill="color" />
      <path d="M25 48 L21 60" stroke="#fff" stroke-width="1" />
    </g>
    <g v-if="tier >= 5">
      <path d="M32 38 L43 42 L41 47 L30 43 Z" fill="#cfd4da" />
      <path d="M34 40 l1 3 M38 41 l1 3" stroke="#6b7280" stroke-width="1" />
    </g>
    <path v-if="tier >= 7" d="M46 14 l4 8 -5 0 6 9" fill="none" stroke="#a855f7" stroke-width="2.5" stroke-linejoin="round" />
    <g v-if="tier >= 9">
      <path d="M50 8 l3 5 -6 1 Z M58 9 l3 6 -6 -1 Z" :fill="color" />
      <circle cx="49" cy="35" r="3" fill="#dc2626" />
    </g>
    <g v-if="gold">
      <circle cx="28" cy="46" r="9" fill="#1f2937" stroke="#f2b01e" stroke-width="3" />
      <path d="M28 46 L32 41" stroke="#fff" stroke-width="2" stroke-linecap="round" />
    </g>
  </svg>
</template>
