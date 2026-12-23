<script setup lang="ts">
import { allShlagemons } from '~/data/shlagemons'
import StatsAdventure from './Adventure.vue'
import StatsBattles from './Battles.vue'
import StatsCollection from './Collection.vue'
import StatsPodiums from './Podiums.vue'

const { t } = useI18n()
const dex = useShlagedexStore()
const stats = useStatsStore()
const missingModal = useDexMissingModalStore()
const k = 'components.stats.Modal'

const tabs = [
  { id: 'collection', icon: 'i-carbon:grid', component: StatsCollection },
  { id: 'podiums', icon: 'i-carbon:trophy', component: StatsPodiums },
  { id: 'battles', icon: 'i-game-icons:crossed-swords', component: StatsBattles },
  { id: 'adventure', icon: 'i-carbon:compass', component: StatsAdventure },
] as const
const active = ref(0)
const body = ref<HTMLElement | null>(null)

/** Nouvelles espèces arrivées, ou forme perdue en évoluant. */
const missing = computed(() => Math.max(0, allShlagemons.length - dex.capturedBaseIds.size))

function select(i: number) {
  active.value = Math.max(0, Math.min(tabs.length - 1, i))
  body.value?.scrollTo?.({ top: 0 })
}

// Balayage horizontal entre onglets (hors des rangées qui défilent elles-mêmes).
let start: { x: number, y: number } | null = null
function onTouchStart(e: TouchEvent) {
  start = (e.target as HTMLElement).closest('[data-swipe-ignore]')
    ? null
    : { x: e.touches[0].clientX, y: e.touches[0].clientY }
}
function onTouchEnd(e: TouchEvent) {
  if (!start)
    return
  const dx = e.changedTouches[0].clientX - start.x
  const dy = e.changedTouches[0].clientY - start.y
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    select(active.value + (dx < 0
      ? 1
      : -1))
  }
}

function showMissing() {
  stats.isVisible = false
  missingModal.open()
}
</script>

<template>
  <UiModal v-model="stats.isVisible" size="2xl" fill content-padding="none">
    <template #title>
      <div class="i-carbon:chart-column" aria-hidden="true" />
      {{ t(`${k}.title`) }}
    </template>

    <div v-if="stats.isVisible" class="h-full min-h-0 flex flex-col" data-test="stats">
      <div role="tablist" class="grid grid-cols-4 shrink-0 border-b border-gray-200 sm:flex dark:border-gray-800 sm:px-2">
        <button
          v-for="(tab, i) in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="active === i"
          class="min-h-11 flex flex-col items-center justify-center gap-0.5 border-b-3 px-1 py-1.5 text-xs sm:flex-row sm:gap-1.5 sm:px-4 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          :class="active === i ? 'border-brand-500 font-bold text-brand-700 dark:text-brand-300' : 'border-transparent opacity-70'"
          :data-test="`stats-tab-${tab.id}`"
          @click="select(i)"
        >
          <span :class="tab.icon" class="text-base" aria-hidden="true" />
          {{ t(`${k}.${tab.id}`) }}
        </button>
      </div>
      <div ref="body" class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto bg-gray-50 p-2.5 dark:bg-gray-950" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
        <div v-if="missing" class="mb-2.5 flex items-center gap-2 border border-brand-500 rounded-lg bg-brand-500/10 px-2.5 py-2 text-sm">
          <span class="min-w-0 flex-1">{{ t(`${k}.missing`, { n: missing }) }}</span>
          <UiButton size="sm" data-test="stats-missing" @click="showMissing">
            {{ t(`${k}.showMissing`) }}
          </UiButton>
        </div>
        <component :is="tabs[active].component" />
      </div>
    </div>
  </UiModal>
</template>
