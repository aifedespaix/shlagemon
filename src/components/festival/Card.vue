<script setup lang="ts">
/** Fête en cours en tête du journal : jours restants, quêtes et coffre. */
const { t } = useI18n()
const { edition, quests, left, value, isClaimed, allClaimed, claimable, claim } = useFestival()
const open = ref(false)
const id = computed(() => edition.value?.festival.id ?? '')
const nameKey = computed(() => (edition.value
  && edition.value.festival.nameKey?.(edition.value.start.getFullYear())) || 'name')
</script>

<template>
  <section
    v-if="edition && quests.length"
    class="flex-none border-2 rounded-lg px-2 py-1"
    :style="{ borderColor: edition.festival.accent }"
    data-test="festival-card"
    :data-festival="id"
  >
    <button type="button" class="w-full flex items-center gap-2 text-left" :aria-expanded="open" @click="open = !open">
      <span :class="edition.festival.icon" :style="{ color: edition.festival.accent }" aria-hidden="true" />
      <span class="flex-1 text-sm font-extrabold">{{ t(`data.festivals.${id}.${nameKey}`) }}</span>
      <span v-if="claimable" class="rounded-full bg-brand-500 px-1.5 text-[11px] text-white font-bold">{{ claimable }}</span>
      <span class="text-[11px] text-slate-500 dark:text-slate-400">{{ t('components.festival.Card.left', { n: left }, left) }}</span>
      <span :class="open ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'" aria-hidden="true" />
    </button>
    <ul v-if="open" class="tiny-scrollbar mt-1 max-h-40 overflow-y-auto">
      <li v-for="quest in quests" :key="quest.id" class="flex items-center gap-2 py-0.5 text-xs">
        <span class="flex-1">{{ t(`data.festivals.${id}.quests.${quest.id}`, { n: quest.min }) }}</span>
        <span v-if="isClaimed(quest)" class="i-carbon-checkmark-filled text-green-600" />
        <UiButton v-else-if="value(quest) >= quest.min" size="xs" @click="claim(quest)">
          {{ t('components.festival.Card.claim') }}
        </UiButton>
        <span v-else class="tabular-nums">{{ value(quest) }}/{{ quest.min }}</span>
      </li>
      <li v-if="edition.festival.chest" class="flex items-center gap-2 py-0.5 text-xs font-bold">
        <span class="i-carbon-gift" aria-hidden="true" />
        <span>{{ t(allClaimed ? 'components.festival.Card.chestWon' : 'components.festival.Card.chest') }}</span>
      </li>
    </ul>
  </section>
</template>
