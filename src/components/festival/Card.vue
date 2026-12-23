<script setup lang="ts">
import { allItems } from '~/data/items'
/** Les quêtes de la fête en cours, dans la carte du journal quand sa tuile est choisie. */
const { t } = useI18n()
const { edition, quests, value, isClaimed, allClaimed, claim } = useFestival()
const id = computed(() => edition.value?.festival.id ?? '')
const reward = computed(() => allItems.find(i => i.id === edition.value?.festival.reward))
</script>

<template>
  <div v-if="edition" class="mt-1" data-test="festival-card">
    <ul>
      <li v-for="quest in quests" :key="quest.id" class="flex items-center gap-2 border-t border-slate-200 py-1.5 dark:border-slate-700">
        <div class="min-w-0 flex-1">
          <div class="text-sm font-bold leading-tight" :class="isClaimed(quest) ? 'text-slate-500 dark:text-slate-400' : ''">
            {{ t(`data.festivals.${id}.quests.${quest.id}`, { n: quest.min }) }}
          </div>
          <div class="mt-1 flex items-center gap-2">
            <div
              class="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
              role="progressbar"
              aria-valuemin="0"
              :aria-valuemax="quest.min"
              :aria-valuenow="isClaimed(quest) ? quest.min : value(quest)"
              :aria-label="t(`data.festivals.${id}.quests.${quest.id}`, { n: quest.min })"
            >
              <div class="h-full bg-emerald-600" :style="{ width: `${(isClaimed(quest) ? 1 : value(quest) / quest.min) * 100}%` }" />
            </div>
            <span class="flex-none text-[11px] text-slate-500 tabular-nums dark:text-slate-400">{{ isClaimed(quest) ? quest.min : value(quest) }}/{{ quest.min }}</span>
          </div>
          <QuestRewardChips v-if="!isClaimed(quest)" class="mt-1" :reward="{ box: quest.box }" />
        </div>
        <span v-if="isClaimed(quest)" class="i-carbon-checkmark-filled flex-none text-emerald-600" :aria-label="t('components.quest.Panel.done')" />
        <UiButton v-else-if="value(quest) >= quest.min" class="flex-none" size="xs" variant="plain" tone="ok" @click="claim(quest)">
          {{ t('components.festival.Card.claim') }}
        </UiButton>
      </li>
    </ul>
    <div v-if="edition.festival.chest" class="flex items-center gap-2 border-t border-slate-200 py-1.5 text-xs font-bold dark:border-slate-700">
      <span class="i-carbon-gift flex-none" aria-hidden="true" />
      <span class="min-w-0 flex-1">{{ t(allClaimed ? 'components.festival.Card.chestWon' : 'components.festival.Card.chest') }}</span>
      <QuestRewardChips v-if="!allClaimed" :reward="{ box: edition.festival.chest.tier }" />
    </div>
    <div v-if="reward" class="flex items-start gap-2 pb-1.5 text-xs" data-test="festival-reward">
      <span class="h-5 w-5 flex-none" :class="[reward.icon, reward.iconClass]" aria-hidden="true" />
      <p class="min-w-0 flex-1">
        <b>{{ t(reward.name) }}</b>
        <span class="text-slate-500 dark:text-slate-400"> · {{ t(reward.details!) }}</span>
      </p>
    </div>
  </div>
</template>
