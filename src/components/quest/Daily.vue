<script setup lang="ts">
/** Les quêtes du jour : avancement, récompense, départ, et un échange par jour. */
import type { DailyQuest } from '~/utils/dailyQuests'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { dailyDone } from '~/utils/dailyQuests'

const { t } = useI18n()
const quests = useQuests()
const daily = computed(() => quests.store.daily)
const k = 'components.quest.Panel.daily'

function label(q: DailyQuest) {
  const type = q.param && (q.key === 'type' || q.key === 'hatch')
    ? t(shlagemonTypes[q.param as keyof typeof shlagemonTypes].name)
    : ''
  const name = q.key === 'zone' || q.key === 'rematch'
    ? quests.zoneName(q.param)
    : undefined
  return t(`${k}.quest.${q.key === 'hatch' && q.param
    ? 'hatchType'
    : q.key}`, {
    n: q.goal,
    type,
    zone: name
      ? t(name)
      : '',
  })
}

const rows = computed(() => (daily.value?.quests ?? []).map((q, index) => ({
  ...q,
  index,
  label: label(q),
  done: dailyDone(q),
  target: quests.dailyTarget(q.key, q.param),
})))
</script>

<template>
  <div v-if="daily" class="mt-1" data-test="quest-daily">
    <ul>
      <li v-for="row in rows" :key="row.key" class="border-t border-slate-200 py-1.5 dark:border-slate-700" data-test="quest-daily-row">
        <div class="flex items-center gap-2">
          <div class="min-w-0 flex-1">
            <div class="text-sm font-bold leading-tight" :class="row.done ? 'text-slate-500 dark:text-slate-400' : ''">
              {{ row.label }}
            </div>
            <div class="mt-1 flex items-center gap-2">
              <div
                class="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
                role="progressbar"
                aria-valuemin="0"
                :aria-valuemax="row.goal"
                :aria-valuenow="row.value"
                :aria-label="row.label"
              >
                <div class="h-full bg-emerald-600" :style="{ width: `${row.value / row.goal * 100}%` }" />
              </div>
              <span class="flex-none text-[11px] text-slate-500 dark:text-slate-400">{{ row.value }}/{{ row.goal }}</span>
            </div>
          </div>
          <span v-if="row.done" class="i-carbon-checkmark-filled flex-none text-lg text-emerald-600" :aria-label="t('components.quest.Panel.done')" />
          <QuestGoButton v-else-if="row.target" :target="row.target" :king="row.key === 'rematch'" />
          <button
            v-if="!row.done && !daily.rerolled"
            type="button"
            class="h-8 w-8 flex flex-none items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-700"
            :aria-label="t(`${k}.reroll`)"
            :title="t(`${k}.reroll`)"
            data-test="quest-daily-reroll"
            @click="quests.rerollDaily(row.index)"
          >
            <span class="i-carbon-renew" aria-hidden="true" />
          </button>
        </div>
      </li>
    </ul>
    <QuestRetake />
    <div class="border-t border-slate-200 pt-1.5 dark:border-slate-700">
      <div class="text-xs">
        {{ t(`${k}.bonus`) }}
      </div>
      <QuestRewardChips class="mt-1" :reward="quests.rewardOf('daily:all')!" />
    </div>
  </div>
</template>
