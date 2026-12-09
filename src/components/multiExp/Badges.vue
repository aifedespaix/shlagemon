<script setup lang="ts">
/**
 * Coup d'œil sur le Multi-EXP : nombre de Shlagémons actifs et places libres.
 * Pastilles plates, sans interaction.
 */
const store = useMultiExpStore()
const { t } = useI18n()

const active = computed(() => store.members.length)
const free = computed(() => Math.max(0, store.slots - store.members.length))
</script>

<template>
  <span class="inline-flex items-center gap-1 text-xs font-semibold tabular-nums">
    <span
      v-tooltip="t('components.multiExp.Badges.active', { n: active })"
      class="bg-primary-600/15 text-primary-700 dark:bg-primary-400/25 dark:text-primary-200 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5"
      :aria-label="t('components.multiExp.Badges.active', { n: active })"
      role="img"
    >
      <span class="i-carbon:user-multiple" aria-hidden="true" />
      {{ active }}
    </span>
    <span
      v-tooltip="t('components.multiExp.Badges.free', { n: free })"
      class="inline-flex items-center gap-0.5 rounded-full bg-gray-200 px-1.5 py-0.5 dark:bg-gray-700"
      :class="free === 0 ? 'opacity-60' : ''"
      :aria-label="t('components.multiExp.Badges.free', { n: free })"
      role="img"
    >
      <span class="i-carbon:add" aria-hidden="true" />
      {{ free }}
    </span>
  </span>
</template>
