<script setup lang="ts">
/** Le panneau Succès à deux onglets : les quêtes (quoi faire) et les succès (ce qui est fait). */
const { t } = useI18n()
const quests = useQuests()
const focus = useAchievementFocusStore()
const tabs = ['quests', 'achievements'] as const
const buttons = ref<HTMLButtonElement[]>([])

// Une notification qui vise un succès ouvre le bon onglet.
watch(() => focus.pendingId, (id) => {
  if (id)
    quests.store.tab = 'achievements'
}, { immediate: true })

function move(step: number) {
  const next = (tabs.indexOf(quests.store.tab) + step + tabs.length) % tabs.length
  quests.store.tab = tabs[next]
  buttons.value[next]?.focus()
}
</script>

<template>
  <div class="h-full min-h-0 min-w-0 w-full flex flex-col">
    <div class="flex flex-none gap-1 p-1" role="tablist" :aria-label="t('components.quest.Panel.tabs.label')">
      <button
        v-for="tab in tabs"
        :key="tab"
        ref="buttons"
        type="button"
        role="tab"
        :aria-selected="quests.store.tab === tab"
        :tabindex="quests.store.tab === tab ? 0 : -1"
        class="relative min-h-8 flex-1 rounded-md px-2 text-sm font-bold"
        :class="quests.store.tab === tab ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300' : 'text-slate-500 dark:text-slate-400'"
        @click="quests.store.tab = tab"
        @keydown.left.prevent="move(-1)"
        @keydown.right.prevent="move(1)"
      >
        {{ t(`components.quest.Panel.tabs.${tab}`) }}
        <span v-if="tab === 'quests' && quests.claimable.value.length" class="ml-1 inline-block min-w-4 rounded-full bg-rose-600 px-1 text-[10px] text-white">{{ quests.claimable.value.length }}</span>
      </button>
    </div>
    <div class="min-h-0 flex-1" role="tabpanel">
      <QuestPanel v-if="quests.store.tab === 'quests'" />
      <PanelAchievements v-else />
    </div>
  </div>
</template>
