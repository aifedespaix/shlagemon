<script setup lang="ts">
import type { Component, CSSProperties } from 'vue'
import type { BadgeColor } from '~/type/badge'
import type { LayoutPanelId, LayoutScene, PanelPlacement, ToolPanelId } from '~/type/layout'
import PanelAchievements from '~/components/panel/Achievements.vue'
import PanelInventory from '~/components/panel/Inventory.vue'
import PanelMap from '~/components/panel/Map.vue'
import PanelShlagedex from '~/components/panel/Shlagedex.vue'
import ShlagemonDetailModal from '~/components/shlagemon/DetailModal.vue'
import { useSwipeHandle } from '~/composables/useSwipeHandle'
import { TOOL_PANELS } from '~/type/layout'
import { HAPTIC } from '~/utils/haptics'
import { computeLayoutGrid } from '~/utils/layoutGrid'

/**
 * Game screen in three layers: the scene and the tool panels at the base, the
 * activities over the scene, the expanded tool on top. Every change of
 * placement is animated with a view transition.
 */

const { t } = useI18n()
const layout = useLayoutStore()
const lockStore = useFeatureLockStore()
const shlagedex = useShlagedexStore()
const usage = useItemUsageStore()
const visit = useZoneVisitStore()

const committed = useViewTransitionState<LayoutScene>(() => layout.layoutScene, scene => JSON.stringify(scene))
const grid = computed(() => computeLayoutGrid(committed.value))
const isMobile = computed(() => committed.value.breakpoint === 'mobile')

const gridStyle = computed<CSSProperties>(() => ({
  gridTemplateColumns: grid.value.columns,
  gridTemplateRows: grid.value.rows,
}))

const LAYER_Z_INDEX = { base: 0, activity: 10, expanded: 20 } as const satisfies Record<PanelPlacement['layer'], number>

function placementOf(id: LayoutPanelId): PanelPlacement | undefined {
  return grid.value.placements[id]
}

/** Position, stacking and view transition name of a panel. */
function panelStyle(id: LayoutPanelId): CSSProperties {
  const placement = placementOf(id)
  if (!placement)
    return {}
  return {
    gridArea: placement.area,
    zIndex: LAYER_Z_INDEX[placement.layer],
    viewTransitionName: `layout-${id}`,
  }
}

function isCovered(id: LayoutPanelId): boolean {
  return placementOf(id)?.covered ?? false
}

interface ToolMeta {
  title: string
  component: Component
  locked: boolean
  badge: number
  badgeColor: BadgeColor
  badgeClick?: () => void
  icon?: string
}

const toolMeta = computed<Record<ToolPanelId, ToolMeta>>(() => ({
  inventory: {
    title: t('components.layout.GameGrid.inventory'),
    component: PanelInventory,
    locked: lockStore.isInventoryLocked,
    badge: usage.unusedItemCount,
    badgeColor: 'primary',
    badgeClick: usage.markAllUsed,
    icon: 'i-carbon-inventory-management',
  },
  achievements: {
    title: t('components.layout.GameGrid.achievements'),
    component: PanelAchievements,
    locked: lockStore.areAchievementsLocked,
    badge: 0,
    badgeColor: 'info',
    icon: 'i-carbon-trophy',
  },
  map: {
    title: t('components.layout.GameGrid.zones'),
    component: PanelMap,
    locked: lockStore.areZonesLocked,
    badge: visit.newZoneCount,
    badgeColor: 'danger',
    badgeClick: visit.markAllAccessibleVisited,
    icon: 'i-carbon-map',
  },
  dex: {
    title: t('components.layout.GameGrid.dex'),
    component: PanelShlagedex,
    locked: lockStore.isShlagedexLocked,
    badge: shlagedex.newCount,
    badgeColor: 'info',
    badgeClick: shlagedex.markAllSeen,
  },
}))

/**
 * Tool panels mounted so far. A tool stays mounted once shown, so its state
 * (scroll, filters, map position) survives while it is hidden.
 */
const mountedTools = ref<ToolPanelId[]>([])
watch(() => committed.value.tools, (tools) => {
  for (const tool of tools) {
    if (!mountedTools.value.includes(tool))
      mountedTools.value.push(tool)
  }
}, { immediate: true })

/** Button shown in the title bar of a tool panel. */
function toolAction(tool: ToolPanelId) {
  if (committed.value.expanded === tool) {
    return {
      icon: isMobile.value ? 'i-carbon-chevron-down' : 'i-carbon-minimize',
      label: t('components.layout.GameGrid.collapse', { panel: toolMeta.value[tool].title }),
    }
  }
  return {
    icon: isMobile.value ? 'i-carbon-chevron-up' : 'i-carbon-fit-to-width',
    label: t('components.layout.GameGrid.expand', { panel: toolMeta.value[tool].title }),
  }
}

type SwipeAction = 'expand' | 'collapse' | 'close'

/** What a swipe in the given direction does to a tool panel. */
function swipeAction(tool: ToolPanelId, direction: 'up' | 'down'): SwipeAction {
  if (committed.value.expanded === tool)
    return 'collapse'
  return direction === 'up'
    ? 'expand'
    : 'close'
}

/**
 * Mobile only: dragging the title bar of the bottom tool. Gesture chain:
 * full screen -down-> split -down-> game alone, and up does the reverse
 * (game alone is reopened with the gamepad). The panel follows the finger and
 * the title bar announces the action once the release would trigger it.
 */
const swipes = Object.fromEntries(TOOL_PANELS.map(tool => [
  tool,
  useSwipeHandle({
    enabled: () => isMobile.value && !!placementOf(tool),
    allowed: () => committed.value.expanded === tool
      ? ['down']
      : ['up', 'down'],
    onSwipe: (direction) => {
      if (swipeAction(tool, direction) === 'close')
        layout.closeTool()
      else
        layout.toggleExpanded(tool)
    },
    commitHaptic: direction => swipeAction(tool, direction) === 'close'
      ? HAPTIC.close
      : HAPTIC.commit,
  }),
])) as Record<ToolPanelId, ReturnType<typeof useSwipeHandle>>

function handleOf(tool: ToolPanelId) {
  if (!isMobile.value)
    return undefined
  const swipe = swipes[tool]
  // While dragging, announce what the nearest direction would do.
  const direction = swipe.offset.value < 0
    ? 'up'
    : 'down'
  const action = swipeAction(tool, direction)
  const labels: Record<SwipeAction, string> = {
    expand: t('components.layout.GameGrid.swipeExpand'),
    collapse: t('components.layout.GameGrid.swipeCollapse'),
    close: t('components.layout.GameGrid.close'),
  }
  const possible = swipe.dragging.value && (action !== 'collapse' || direction === 'down')
    && (direction === 'down' || action === 'expand')
  return {
    listeners: swipe.handlers,
    armed: swipe.armedDirection.value !== null,
    dragging: swipe.dragging.value,
    action: possible ? action : undefined,
    label: labels[action],
  }
}

/** Panel style, following the finger while its title bar is dragged. */
function toolStyle(tool: ToolPanelId): CSSProperties {
  const swipe = swipes[tool]
  const style = panelStyle(tool)
  if (!swipe.dragging.value)
    return style
  const limit = 90
  const dy = Math.max(-limit, Math.min(limit, swipe.offset.value * 0.6))
  return {
    ...style,
    transform: `translateY(${dy}px)`,
    transition: 'none',
    boxShadow: swipe.armedDirection.value
      ? `0 0 0 2px ${swipeAction(tool, swipe.armedDirection.value) === 'close'
        ? 'rgb(251 113 133 / 0.85)'
        : 'rgb(45 212 191 / 0.8)'}`
      : undefined,
    opacity: swipeAction(tool, 'down') === 'close' && swipe.offset.value > 0
      ? 1 - Math.min(0.35, swipe.offset.value / 400)
      : undefined,
  }
}

/** Escape brings an expanded tool back to its place. */
function onToolKeydown(tool: ToolPanelId, event: KeyboardEvent): void {
  if (event.key === 'Escape' && committed.value.expanded === tool) {
    event.stopPropagation()
    layout.toggleExpanded(tool)
  }
}
</script>

<template>
  <div class="layout-stage h-full w-full select-none overflow-hidden p-1" :style="gridStyle">
    <UiPanelWrapper
      v-if="placementOf('infos')"
      is-inline
      class="layout-panel"
      :style="panelStyle('infos')"
    >
      <PanelPlayerInfos />
    </UiPanelWrapper>

    <UiPanelWrapper
      v-if="committed.scene && placementOf('scene')"
      :collapsible="false"
      class="layout-panel"
      :class="{ 'layout-covered': isCovered('scene') }"
      :style="panelStyle('scene')"
      :inert="isCovered('scene') || undefined"
    >
      <PanelScene :kind="committed.scene" class="flex-1" />
    </UiPanelWrapper>

    <template v-for="tool in TOOL_PANELS" :key="tool">
      <UiPanelWrapper
        v-if="mountedTools.includes(tool)"
        v-show="placementOf(tool)"
        :title="toolMeta[tool].title"
        :collapsible="false"
        :is-locked="toolMeta[tool].locked"
        :badge="toolMeta[tool].badge"
        :badge-color="toolMeta[tool].badgeColor"
        :badge-click="toolMeta[tool].badgeClick"
        class="layout-panel"
        :class="{
          'layout-covered': isCovered(tool),
          'layout-raised': placementOf(tool)?.layer === 'expanded',
        }"
        :style="toolStyle(tool)"
        :handle="handleOf(tool)"
        :inert="isCovered(tool) || undefined"
        role="region"
        :aria-label="toolMeta[tool].title"
        @keydown="onToolKeydown(tool, $event)"
      >
        <template #icon>
          <IconShlagedex v-if="tool === 'dex'" class="h-4 w-4" />
          <div v-else :class="toolMeta[tool].icon" />
        </template>
        <template #actions>
          <button
            type="button"
            class="h-7 w-7 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 dark:hover:bg-gray-800 dark:hover:text-white"
            :aria-label="toolAction(tool).label"
            :aria-expanded="committed.expanded === tool"
            @click.stop="layout.toggleExpanded(tool)"
          >
            <div :class="toolAction(tool).icon" aria-hidden="true" />
          </button>
        </template>
        <component :is="toolMeta[tool].component" v-if="tool !== 'dex' || shlagedex.shlagemons.length" />
      </UiPanelWrapper>
    </template>

    <UiPanelWrapper
      v-if="committed.activity && placementOf('activity')"
      :collapsible="false"
      class="layout-panel layout-raised"
      :class="{ 'layout-covered': isCovered('activity') }"
      :style="panelStyle('activity')"
      :inert="isCovered('activity') || undefined"
    >
      <PanelActivity :kind="committed.activity" class="flex-1" />
    </UiPanelWrapper>

    <InventoryWearableItemModal />
    <ShlagemonEvolutionModal />
    <ShlagemonTypeChartModal />
    <ShlagemonWearableEquipModal />
    <ShlagemonDetailModal />
    <ShlagemonDexInfoModal />
  </div>
</template>

<style scoped>
.layout-stage {
  display: grid;
  gap: 0.25rem;
}

.layout-panel {
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  transition:
    filter 300ms ease,
    opacity 300ms ease;
}

.layout-raised {
  box-shadow:
    0 10px 30px -10px rgb(15 23 42 / 0.45),
    0 2px 6px rgb(15 23 42 / 0.15);
}

.layout-covered {
  filter: brightness(0.55) saturate(0.8);
  pointer-events: none;
}
</style>
