<script setup lang="ts">
defineProps<{
  label: string
  value: string
  /** Complément discret à droite de la valeur. */
  sub?: string
  tone?: 'good' | 'bad'
  /** Barre de progression (0-100). */
  percent?: number
}>()
</script>

<template>
  <StatsCard>
    <div class="text-xs opacity-60">
      {{ label }}
    </div>
    <div class="text-xl font-extrabold leading-tight tabular-nums" :class="tone === 'bad' ? 'text-red-600 dark:text-red-400' : tone === 'good' ? 'text-emerald-600 dark:text-emerald-400' : ''">
      {{ value }} <small v-if="sub" class="text-xs font-medium opacity-60">{{ sub }}</small>
    </div>
    <div v-if="percent !== undefined" class="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-500/25">
      <div class="h-full rounded-full bg-brand-500" :style="{ width: `${Math.min(100, percent)}%` }" />
    </div>
  </StatsCard>
</template>
