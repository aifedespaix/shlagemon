<script setup lang="ts">
/** Une ligne de quête : état, libellé, récompense et action. */
import type { QuestReward } from '~/composables/useQuests'
import type { QuestTarget } from '~/type/quest'

defineProps<{
  label: string
  /** Où et comment faire, sous le libellé de l'étape en cours. */
  hint?: string
  done: boolean
  current?: boolean
  optional?: boolean
  reward?: QuestReward | null
  claimable?: boolean
  /** Identifiant de l'étape : affiche sa barre si elle demande une quantité. */
  quest?: string
  target?: QuestTarget
  king?: boolean
}>()
const emit = defineEmits<{ (e: 'go'): void, (e: 'claim'): void }>()
const { t } = useI18n()
const quests = useQuests()
</script>

<template>
  <div class="flex items-start gap-2 border-t border-slate-200 py-1.5 text-sm dark:border-slate-700">
    <span
      class="mt-0.5 h-4.5 w-4.5 flex flex-none items-center justify-center border-2 rounded-full text-[10px]"
      :class="done ? 'border-emerald-600 bg-emerald-600 text-white' : current ? 'border-brand-500' : 'border-slate-300 dark:border-slate-600'"
      aria-hidden="true"
    >
      <span v-if="done" class="i-carbon-checkmark" />
    </span>
    <div class="min-w-0 flex-1">
      <div :class="done ? 'text-slate-500 dark:text-slate-400' : current ? 'font-bold' : ''">
        <span v-if="done" class="sr-only">{{ t('components.quest.Panel.done') }}</span>
        {{ label }}
        <span v-if="optional" class="text-[11px] text-slate-500 font-normal dark:text-slate-400">· {{ t('components.quest.Panel.optional') }}</span>
      </div>
      <div v-if="hint && current && !done" class="text-xs text-slate-600 dark:text-slate-300">
        <span class="i-carbon-location mr-0.5 inline-block align-text-bottom" aria-hidden="true" />{{ hint }}
      </div>
      <slot />
      <div v-if="reward && (claimable || (current && !done))" class="mt-0.5">
        <QuestRewardChips :reward="reward" />
      </div>
      <QuestProgress v-if="current && !done && quest" :step="quest" class="mt-0.5" />
      <QuestPlaces v-if="current && !done && quest" :step="quest" class="mt-0.5" />
      <div v-if="current && !done && target && !quests.isHere(target, king) && quests.goBlockedReason(target)" class="text-[11px] text-slate-500 dark:text-slate-400">
        {{ quests.goBlockedReason(target) }}
      </div>
    </div>
    <UiButton v-if="claimable" size="xs" variant="plain" tone="ok" @click="emit('claim')">
      {{ t('components.quest.Panel.claim') }}
    </UiButton>
    <QuestGoButton v-else-if="!done && target" :target="target" :king="king" :variant="current ? 'plain' : 'tonal'" @go="emit('go')" />
  </div>
</template>
