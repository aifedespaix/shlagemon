<script setup lang="ts">
/** Une série : portrait, avancement, réplique et étape en cours. */
const props = defineProps<{ id: string, full?: boolean }>()
const emit = defineEmits<{ (e: 'go'): void }>()
const { t } = useI18n()
const quests = useQuests()

const state = computed(() => quests.seriesState(props.id))
const claimable = computed(() => new Set(quests.claimable.value))
/** Dans les détails : tout le chemin parcouru ; sinon l'étape en cours et les récompenses en attente. */
const shown = computed(() => state.value.series.steps
  .map((step, i) => ({ ...step, n: i + 1 }))
  .filter(s => s.n <= state.value.count + 1
    && (props.full || s.n === state.value.count + 1 || claimable.value.has(s.id))))

function go(target: NonNullable<typeof shown.value[number]['target']>) {
  emit('go')
  quests.go(target, target.kind === 'zone' && !!target.king)
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex items-center gap-2">
      <div class="h-12 w-12 flex flex-none items-center justify-center overflow-hidden">
        <CharacterImage :id="state.series.giver" :alt="t(`data.questSeries.${id}.title`)" :icon="state.series.icon" class="h-full w-full object-cover object-top" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-baseline gap-2">
          <span class="min-w-0 flex-1 text-sm font-extrabold">{{ t(`data.questSeries.${id}.title`) }}</span>
          <span class="text-xs text-slate-500 dark:text-slate-400">{{ state.count }}/{{ state.total }}</span>
        </div>
        <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
          <div class="h-full bg-brand-500" :style="{ width: `${state.count / state.total * 100}%` }" />
        </div>
      </div>
    </div>
    <p class="text-xs italic">
      {{ state.step ? quests.seriesText(id, state.count + 1, 'line') : t(`data.questSeries.${id}.outro`) }}
    </p>
    <QuestStep
      v-for="s in shown"
      :key="s.id"
      :label="quests.seriesText(id, s.n, 'title')"
      :hint="quests.seriesText(id, s.n, 'hint')"
      :done="!!quests.store.done[s.id]"
      :current="s.n === state.count + 1"
      :reward="quests.rewardOf(s.id)"
      :claimable="claimable.has(s.id)"
      :can-go="!!s.target"
      :blocked="s.target ? quests.blockedReason(s.target) : undefined"
      @go="go(s.target!)"
      @claim="quests.claim([s.id])"
    />
  </div>
</template>
