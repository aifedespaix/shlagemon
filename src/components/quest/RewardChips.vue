<script setup lang="ts">
import type { QuestReward } from '~/composables/useQuests'
import { allItems } from '~/data/items'
import { formatExact } from '~/utils/formatCompact'

const props = defineProps<{ reward: QuestReward }>()
const item = computed(() => allItems.find(i => i.id === props.reward.item))
const { t, locale } = useI18n()
const chip = 'inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300'
</script>

<template>
  <span class="flex flex-wrap gap-1">
    <span v-if="item" :class="chip">
      <span :class="[item.icon, item.iconClass]" aria-hidden="true" />
      {{ t(item.name) }}
    </span>
    <span v-if="reward.box" :class="chip">{{ t(`components.lootbox.tier.${reward.box}`) }}</span>
    <span v-if="reward.dollars" :class="chip"><UiCurrencyAmount :amount="reward.dollars" currency="shlagidolar" compact /></span>
    <span v-if="reward.shlagpur" :class="chip"><UiCurrencyAmount :amount="reward.shlagpur" currency="shlagpur" compact /></span>
    <span v-if="reward.balls" :class="chip">
      <BallIcon :ball="reward.balls.id" :label="t('components.quest.Panel.balls')" class="h-3 w-3" />
      ×{{ formatExact(reward.balls.qty, locale) }}
    </span>
  </span>
</template>
