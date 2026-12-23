<script setup lang="ts">
/** Histogramme : valeur au survol ou au toucher, repères sous l'axe. */
const props = defineProps<{ items: { value: number, tip: string }[], axis: string[] }>()
const max = computed(() => Math.max(1, ...props.items.map(i => i.value)))
</script>

<template>
  <div>
    <div class="h-24 flex items-end gap-0.5">
      <span v-for="(item, i) in props.items" :key="i" v-tooltip="item.tip" class="h-full min-w-0 flex flex-1 items-end">
        <span class="block w-full rounded-t bg-brand-500" :style="{ height: `${Math.max(2, (item.value / max) * 100)}%` }" />
      </span>
    </div>
    <div class="mt-1 flex justify-between text-[11px] opacity-60">
      <span v-for="label in props.axis" :key="label">{{ label }}</span>
    </div>
  </div>
</template>
