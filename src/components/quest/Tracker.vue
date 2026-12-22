<script setup lang="ts">
/** Une seule ligne sur la scène : la quête en cours, ou sa récompense à prendre. */
const { t } = useI18n()
const quests = useQuests()
const layout = useLayoutStore()
const mobile = useMobileTabStore()
const ui = useUIStore()
const lock = useFeatureLockStore()
const { visible: labVisible } = useLabObjective()

const current = computed(() => quests.current.value)
const claimable = computed(() => quests.claimable.value.length)
// L'objectif du labo garde la place quand il est affiché et qu'il n'y a rien à prendre.
const visible = computed(() => !lock.areAchievementsLocked
  && (claimable.value > 0 || (!!current.value && !labVisible.value)))

const label = computed(() => {
  const step = current.value?.step
  if (!step)
    return t('components.quest.Panel.allDone')
  const name = quests.zoneName(step.zone)
  return t(step.label, {
    zone: name
      ? t(name)
      : '',
  })
})

function openPanel() {
  quests.store.tab = 'quests'
  if (ui.isMobile) {
    if (mobile.current !== 'achievements')
      mobile.toggle('achievements')
    return
  }
  if (layout.sidebar.folded.achievements)
    layout.foldSidebarTool('achievements')
}
</script>

<template>
  <div
    v-if="visible"
    class="quest-tracker mx-1.5 mt-1 flex flex-none items-center gap-1.5 rounded-lg px-2 py-1 text-xs"
    data-test="quest-tracker"
  >
    <button type="button" class="min-h-7 min-w-0 flex flex-1 items-center gap-1.5 text-left" @click="openPanel">
      <span class="i-carbon-flag-filled flex-none" aria-hidden="true" />
      <span class="min-w-0 truncate font-bold">{{ claimable ? t('components.quest.Panel.toClaim', { n: claimable }, claimable) : label }}</span>
    </button>
    <UiButton v-if="claimable" size="xs" variant="plain" tone="ok" @click="quests.claim(quests.claimable.value)">
      {{ t('components.quest.Panel.claim') }}
    </UiButton>
    <UiButton
      v-else-if="current?.step.target"
      size="xs"
      variant="tonal"
      :disabled="!!quests.blockedReason(current.step.target)"
      :aria-label="quests.blockedReason(current.step.target) ?? t('components.quest.Panel.go')"
      @click="quests.goStep(current.step)"
    >
      {{ t('components.quest.Panel.go') }}
    </UiButton>
  </div>
</template>

<style scoped>
.quest-tracker {
  background: var(--sc-glass);
  color: var(--sc-fg);
  box-shadow: var(--sc-shadow);
  backdrop-filter: blur(8px);
}
</style>
