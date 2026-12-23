<script setup lang="ts">
/** Le panneau Succès à deux onglets : les quêtes (quoi faire) et les succès (ce qui est fait). */
const { t } = useI18n()
const quests = useQuests()
const focus = useAchievementFocusStore()
const tabs = ['quests', 'achievements'] as const
const buttons = ref<HTMLButtonElement[]>([])
const achievements = useAchievementsStore()
const festival = useFestival()
/** Récompenses qui attendent dans chaque onglet. */
const rewards = computed(() => ({
  quests: quests.claimable.value.length + festival.claimable.value,
  achievements: achievements.claimableList.length,
}))

// Une notification qui vise un succès ouvre le bon onglet.
watch(() => focus.pendingId, (id) => {
  if (id)
    quests.store.tab = 'achievements'
}, { immediate: true })

/* Au doigt : glisser vers la gauche mène aux succès, vers la droite aux quêtes. */
const SWIPE_PX = 60
let start: { x: number, y: number, at: number } | null = null
/** Côté d'où arrive le contenu après un glissement. */
const slide = ref<'left' | 'right' | null>(null)

/** Ce qui défile déjà en largeur (tuiles des quêtes, filtres) garde son geste. */
function ownsSwipe(target: EventTarget | null, root: EventTarget | null) {
  for (let el = target as HTMLElement | null; el && el !== root; el = el.parentElement) {
    if (el.matches('[role="listbox"], input, textarea, select'))
      return true
    if (el.scrollWidth > el.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(el).overflowX))
      return true
  }
  return false
}
function onTouchStart(e: TouchEvent) {
  const [touch] = e.touches
  start = e.touches.length === 1 && !ownsSwipe(e.target, e.currentTarget)
    ? { x: touch.clientX, y: touch.clientY, at: e.timeStamp }
    : null
}
function onTouchEnd(e: TouchEvent) {
  const from = start
  start = null
  if (!from || e.timeStamp - from.at > 600)
    return
  const dx = e.changedTouches[0].clientX - from.x
  const dy = e.changedTouches[0].clientY - from.y
  // Franchement horizontal : un défilement un peu de travers ne change pas d'onglet.
  if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5)
    return
  const next = tabs[tabs.indexOf(quests.store.tab) + (dx < 0
    ? 1
    : -1)]
  if (!next)
    return
  slide.value = dx < 0
    ? 'right'
    : 'left'
  quests.store.tab = next
}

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
        @click="slide = null, quests.store.tab = tab"
        @keydown.left.prevent="move(-1)"
        @keydown.right.prevent="move(1)"
      >
        {{ t(`components.quest.Panel.tabs.${tab}`) }}
        <UiBadge v-if="rewards[tab]" color="primary" size="xs" inline class="ml-1">
          {{ rewards[tab] > 99 ? '99+' : rewards[tab] }}
        </UiBadge>
      </button>
    </div>
    <div
      class="min-h-0 flex-1 overflow-hidden"
      role="tabpanel"
      data-test="quest-hub-panel"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
      @touchcancel.passive="start = null"
    >
      <div :key="quests.store.tab" class="h-full min-h-0" :class="slide ? `slide-from-${slide}` : ''">
        <QuestPanel v-if="quests.store.tab === 'quests'" />
        <PanelAchievements v-else />
      </div>
    </div>
  </div>
</template>

<style scoped>
.slide-from-right {
  animation: slide-from-right 180ms ease-out;
}
.slide-from-left {
  animation: slide-from-left 180ms ease-out;
}
@keyframes slide-from-right {
  from {
    transform: translateX(24%);
    opacity: 0;
  }
}
@keyframes slide-from-left {
  from {
    transform: translateX(-24%);
    opacity: 0;
  }
}
</style>
