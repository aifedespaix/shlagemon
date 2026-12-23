<script setup lang="ts">
/** Barres nommées. Avec `signed`, elles partent du centre : gains à droite, pertes à gauche. */
const props = defineProps<{ rows: { label: string, value: number, text: string }[], signed?: boolean, scale?: number }>()
const { t } = useI18n()
const max = computed(() => props.scale ?? Math.max(1, ...props.rows.map(r => Math.abs(r.value))))
const share = (value: number) => (Math.abs(value) / max.value) * 100
</script>

<template>
  <p v-if="!props.rows.length" class="text-xs opacity-60">
    {{ t('components.stats.Modal.empty') }}
  </p>
  <div v-else class="flex flex-col gap-1.5 text-xs">
    <div v-for="row in props.rows" :key="row.label" class="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2">
      <span class="truncate">{{ row.label }}</span>
      <span v-if="props.signed" class="relative h-2">
        <span class="absolute left-1/2 h-3 w-px bg-gray-500/60 -top-0.5" />
        <span v-if="row.value > 0" class="absolute left-1/2 h-full rounded-r bg-emerald-600" :style="{ width: `${share(row.value) / 2}%` }" />
        <span v-else-if="row.value < 0" class="absolute right-1/2 h-full rounded-l bg-red-600" :style="{ width: `${share(row.value) / 2}%` }" />
      </span>
      <span v-else class="h-2 overflow-hidden rounded bg-gray-500/20">
        <span class="block h-full rounded-r bg-brand-500" :style="{ width: `${share(row.value)}%` }" />
      </span>
      <b class="text-right tabular-nums" :class="props.signed ? (row.value < 0 ? 'text-red-600 dark:text-red-400' : row.value > 0 ? 'text-emerald-600 dark:text-emerald-400' : '') : ''">{{ row.text }}</b>
    </div>
  </div>
</template>
