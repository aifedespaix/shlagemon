<script setup lang="ts">
/** Où en est une quête à plusieurs lieux : fait ou à faire, le prochain en évidence. */
const props = defineProps<{ step: string }>()
const { t } = useI18n()
const quests = useQuests()
const places = computed(() => quests.stepPlaces(props.step))
const next = computed(() => quests.nextPlace(props.step)?.zone)
/** Une vingtaine de rois ne tient pas en liste : seul le prochain est nommé. */
const compact = computed(() => places.value.length > 8)
function name(id: string) {
  const key = quests.zoneName(id)
  return key
    ? t(key)
    : id
}
</script>

<template>
  <div v-if="places.length && next" data-test="quest-places">
    <div v-if="compact" class="text-xs font-bold">
      {{ t('components.quest.Panel.nextPlace', { zone: name(next) }) }}
    </div>
    <ul v-else class="flex flex-wrap gap-1">
      <li
        v-for="p in places"
        :key="p.zone"
        class="flex items-center gap-0.5 border rounded px-1 text-[11px] leading-5"
        :class="p.done
          ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
          : p.zone === next
            ? 'border-brand-500 font-bold'
            : 'border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400'"
      >
        <span v-if="p.done" class="i-carbon-checkmark" aria-hidden="true" />
        {{ name(p.zone) }}
        <span v-if="p.done" class="sr-only">{{ t('components.quest.Panel.done') }}</span>
      </li>
    </ul>
  </div>
</template>
