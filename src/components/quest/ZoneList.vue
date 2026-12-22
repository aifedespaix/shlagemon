<script setup lang="ts">
/** Les quêtes d'une zone, dans sa fiche sur la carte. Un toucher ouvre les détails. */
const props = defineProps<{ zoneId: string }>()
const { t } = useI18n()
const quests = useQuests()
const lock = useFeatureLockStore()
const list = computed(() => lock.areAchievementsLocked
  ? []
  : quests.zoneQuests(props.zoneId))
const icons = {
  main: 'i-carbon-flag-filled',
  book: 'i-carbon-notebook',
  discovery: 'i-carbon-search',
  arc: 'i-carbon-chat',
  series: 'i-carbon-chat',
}
</script>

<template>
  <section v-if="list.length" class="flex flex-col gap-1" :aria-label="t('components.quest.Panel.here')" data-test="zone-quests">
    <h3 class="text-[11px] font-bold tracking-wide uppercase opacity-70">
      {{ t('components.quest.Panel.here') }}
    </h3>
    <button
      v-for="(q, i) in list"
      :key="`${q.id}-${i}`"
      type="button"
      class="min-h-11 flex items-center gap-2 border rounded-lg px-2 py-1 text-left"
      :class="q.kind === 'main' ? 'border-brand-500 bg-brand-500/10' : 'border-slate-300 dark:border-slate-600'"
      @click="quests.openDetail(q.id)"
    >
      <span class="flex-none" :class="icons[q.kind]" aria-hidden="true" />
      <span class="min-w-0 flex-1">
        <span class="block truncate text-sm font-bold">{{ q.title }}</span>
        <span class="block truncate text-[11px] opacity-70">{{ q.detail }}</span>
      </span>
      <span class="i-carbon-chevron-right flex-none opacity-60" aria-hidden="true" />
    </button>
  </section>
</template>
