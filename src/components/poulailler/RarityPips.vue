<script setup lang="ts">
/** Rareté 1-100 résumée en 5 paliers (pastilles + nom lisible). */
const props = defineProps<{ rarity: number, label?: boolean }>()
const { t } = useI18n()
const tier = computed(() => Math.min(5, Math.max(1, Math.ceil(props.rarity / 20))))
const name = computed(() => t(`components.panel.Poulailler.tier.${tier.value}`) as string)
</script>

<template>
  <span class="inline-flex items-center gap-1.5" :title="`${name} · ${rarity}`">
    <span class="inline-flex gap-0.5" aria-hidden="true">
      <i
        v-for="n in 5"
        :key="n"
        class="h-1.5 w-1.5 rounded-full"
        :class="n <= tier ? 'bg-amber-500' : 'bg-gray-300 dark:bg-gray-600'"
      />
    </span>
    <span v-if="label">{{ name }}</span>
    <span v-else class="sr-only">{{ name }}</span>
  </span>
</template>
