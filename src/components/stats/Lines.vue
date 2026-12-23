<script setup lang="ts">
defineProps<{ rows: { label: string, value: string, tone?: 'bad' }[] }>()
</script>

<template>
  <dl class="text-[13px] divide-y divide-gray-200 dark:divide-gray-800">
    <div v-for="row in rows" :key="row.label" class="flex justify-between gap-3 py-1">
      <dt class="min-w-0">
        {{ row.label }}
      </dt>
      <dd class="text-right font-bold tabular-nums" :class="row.tone === 'bad' ? 'text-red-600 dark:text-red-400' : ''">
        {{ row.value }}
      </dd>
    </div>
  </dl>
</template>
