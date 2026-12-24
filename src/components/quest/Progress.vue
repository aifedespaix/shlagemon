<script setup lang="ts">
/** Barre d'une quête à quantité, avec le compte écrit ; rien pour les autres. */
import { formatCompact } from '~/utils/formatCompact'

const props = defineProps<{ step: string }>()
const { locale } = useI18n()
const quests = useQuests()
const progress = computed(() => quests.stepProgress(props.step))
const text = computed(() => progress.value
  ? `${formatCompact(progress.value.value, locale.value)} / ${formatCompact(progress.value.min, locale.value)}`
  : '')
</script>

<template>
  <div v-if="progress" data-test="quest-progress">
    <div class="flex items-center gap-2">
      <div
        class="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
        role="progressbar"
        aria-valuemin="0"
        :aria-valuemax="progress.min"
        :aria-valuenow="progress.value"
        :aria-valuetext="text"
      >
        <div class="h-full bg-emerald-600" :style="{ width: `${progress.value / progress.min * 100}%` }" />
      </div>
      <span class="flex-none text-[11px] font-bold tabular-nums">{{ text }}</span>
    </div>
    <div v-if="progress.note" class="text-[11px] text-slate-500 dark:text-slate-400">
      {{ progress.note }}
    </div>
  </div>
</template>
