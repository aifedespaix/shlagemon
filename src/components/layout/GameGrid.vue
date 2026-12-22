<script setup lang="ts">
import type { Component, CSSProperties } from 'vue'
import type { RailItem } from '~/components/layout/SidebarRail.vue'
import type { BadgeColor } from '~/type/badge'
import type { LayoutPanelId, LayoutScene, PanelPlacement, ToolPanelId } from '~/type/layout'
import type { SidebarTool } from '~/utils/sidebarLayout'
import SidebarRail from '~/components/layout/SidebarRail.vue'
import NotificationPanel from '~/components/notification/Panel.vue'
import PanelAchievements from '~/components/panel/Achievements.vue'
import PanelInventory from '~/components/panel/Inventory.vue'
import PanelMap from '~/components/panel/Map.vue'
import PanelShlagedex from '~/components/panel/Shlagedex.vue'
import ShlagemonDetailModal from '~/components/shlagemon/DetailModal.vue'
import { useSwipeHandle } from '~/composables/useSwipeHandle'
import { allShlagemons } from '~/data/shlagemons'
import { TOOL_PANELS } from '~/type/layout'
import { HAPTIC } from '~/utils/haptics'
import { computeLayoutGrid } from '~/utils/layoutGrid'
import { rightColumnBoxes as computeRightBoxes, RIGHT_MAX_RATIO, RIGHT_MIN_RATIO } from '~/utils/notifications'
import { boxStyle, FOLDED_HEIGHT, isSplit, RAIL_OFFSET, RAIL_WIDTH, SIDE_WIDTH, SIDEBAR_TOOLS, sidebarBoxes } from '~/utils/sidebarLayout'

/**
 * Game screen in three layers: the scene and the tool panels at the base, the
 * activities over the scene, the expanded tool on top. Every change of
 * placement is animated with a view transition.
 */

const { t } = useI18n()
const layout = useLayoutStore()
const back = useBackNavigationStore()
const lockStore = useFeatureLockStore()
const boostModal = useBoostModalStore()
const shlagedex = useShlagedexStore()
const dexMissing = useDexMissingModalStore()
const usage = useItemUsageStore()
const resistance = useResistanceStore()
const croaModal = useCroaModal()
const beltModal = useBeltModal()
const visit = useZoneVisitStore()
const zoneStore = useZoneStore()
const ui = useUIStore()
const travel = useZoneTravelStore()
const notifications = useNotificationsStore()

const committed = useViewTransitionState<LayoutScene>(() => layout.layoutScene, scene => JSON.stringify(scene), (from, to) =>
  // Same scene and activity: only the tools around it changed, the scene is resized.
  from.breakpoint === to.breakpoint && from.scene === to.scene && from.activity === to.activity
    ? 'resize'
    : 'switch', () => travel.active || Date.now() - travel.arrivalAt < 300)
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
    badgeColor: 'primary',
    icon: 'i-carbon-trophy',
  },
  map: {
    title: `${t('components.layout.GameGrid.zones')} · ${t(zoneStore.current.name)}`,
    component: PanelMap,
    locked: lockStore.areZonesLocked,
    badge: visit.newZoneCount,
    badgeColor: 'primary',
    badgeClick: visit.markAllAccessibleVisited,
    icon: 'i-carbon-map',
  },
  dex: {
    title: t('components.layout.GameGrid.dex'),
    component: PanelShlagedex,
    locked: lockStore.isShlagedexLocked,
    badge: shlagedex.newCount,
    badgeColor: 'primary',
    badgeClick: shlagedex.markAllSeen,
  },
  // Mobile only: on desktop the journal has its own panel in the right column.
  notifications: {
    title: t('components.notification.Panel.title'),
    component: NotificationPanel,
    locked: false,
    badge: notifications.unreadCount,
    badgeColor: 'primary',
    badgeClick: notifications.markAllRead,
    icon: 'i-carbon-notification',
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

/**
 * The map is the heaviest panel (Leaflet, markers, tiles): it is mounted
 * hidden as soon as the game is idle and the zones are unlocked, so that the
 * first opening (or the first trip) does not pay for its creation.
 */
if (typeof window !== 'undefined') {
  watch(() => !lockStore.areZonesLocked, (free) => {
    if (!free || mountedTools.value.includes('map'))
      return
    const mount = () => {
      if (!mountedTools.value.includes('map'))
        mountedTools.value.push('map')
    }
    if ('requestIdleCallback' in window)
      window.requestIdleCallback(mount, { timeout: 4000 })
    else
      setTimeout(mount, 2000)
  }, { immediate: true })
}

/**
 * Closing a tool panel. The map gives the center back to the scene. Mobile:
 * back to the game alone (like a swipe down on the sheet). Desktop: only a flyout has a cross. The deployed sidebar
 * has none (the rail button and « [ » reduce the column), and the map and dex columns are permanent.
 */
function closeAction(tool: ToolPanelId): (() => void) | null {
  if (tool === 'map')
    return () => layout.closeMap()
  if (isMobile.value)
    return () => layout.closeTool()
  if (isSidebarTool(tool) && isFlyout(tool))
    return () => layout.closeFlyout()
  return null
}

function closeLabel(tool: ToolPanelId): string {
  return t('components.layout.GameGrid.closePanel', { panel: toolMeta.value[tool].title })
}

/** Button shown in the title bar of a tool panel. */
function toolAction(tool: ToolPanelId) {
  if (committed.value.expanded === tool) {
    return {
      icon: isMobile.value ? 'i-carbon-chevron-down' : 'i-carbon-minimize',
      label: t('components.layout.GameGrid.collapse', { panel: toolMeta.value[tool].title }),
    }
  }
  return {
    icon: isMobile.value ? 'i-carbon-chevron-up' : 'i-carbon-maximize',
    label: t('components.layout.GameGrid.expand', { panel: toolMeta.value[tool].title }),
  }
}

/** Fold button of a deployed sidebar panel: a chevron towards where the panel goes. */
function foldAction(tool: ToolPanelId) {
  const panel = toolMeta.value[tool].title
  const folded = !!layout.sidebar.folded[tool as SidebarTool]
  return {
    folded,
    icon: folded ? 'i-carbon-chevron-down' : 'i-carbon-chevron-up',
    label: folded
      ? t('components.layout.GameGrid.unfold', { panel })
      : t('components.layout.GameGrid.fold', { panel }),
  }
}

type SwipeAction = 'expand' | 'collapse' | 'close'

/** What a swipe in the given direction does to a tool panel. */
function swipeAction(tool: ToolPanelId, direction: 'up' | 'down'): SwipeAction {
  if (tool === 'map')
    return 'close'
  if (committed.value.expanded === tool)
    return 'collapse'
  return direction === 'up'
    ? 'expand'
    : 'close'
}

/**
 * Mobile only: dragging the title bar of the bottom sheet. Gesture chain:
 * full height -down-> sheet -down-> game alone, and up does the reverse
 * (game alone is reopened with the gamepad). The map only closes downwards. The panel follows the finger and
 * the title bar announces the action once the release would trigger it.
 */
const swipes = Object.fromEntries(TOOL_PANELS.map(tool => [
  tool,
  useSwipeHandle({
    enabled: () => isMobile.value && !!placementOf(tool),
    allowed: () => tool === 'map' || committed.value.expanded === tool
      ? ['down']
      : ['up', 'down'],
    onSwipe: (direction) => {
      if (swipeAction(tool, direction) === 'close')
        closeAction(tool)?.()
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

function isSidebarTool(tool: ToolPanelId): tool is SidebarTool {
  return (SIDEBAR_TOOLS as readonly ToolPanelId[]).includes(tool)
}

const sidebarPanels = computed(() => SIDEBAR_TOOLS.filter(tool => committed.value.tools.includes(tool)))
const boxes = computed(() => sidebarBoxes(sidebarPanels.value, layout.sidebar))

/** Whether a sidebar tool is shown as a flyout over the scene (column reduced to its rail). */
function isFlyout(tool: ToolPanelId): boolean {
  return !isMobile.value && isSidebarTool(tool) && committed.value.railed
    && committed.value.expanded !== tool && layout.flyout === tool
}

/** Whether a tool is currently on screen. */
function isToolVisible(tool: ToolPanelId): boolean {
  if (!placementOf(tool))
    return false
  if (!isMobile.value && isSidebarTool(tool) && committed.value.railed && committed.value.expanded !== tool)
    return layout.flyout === tool
  return true
}

/** Whether the tool lives in the deployed sidebar (not expanded, not a flyout). */
function inDeployedSidebar(tool: ToolPanelId): tool is SidebarTool {
  return !isMobile.value && isSidebarTool(tool) && !committed.value.railed && committed.value.expanded !== tool
}

/** Sidebar tools get their height from the sidebar state, or float as a flyout. */
function sidebarStyle(tool: ToolPanelId, style: CSSProperties): CSSProperties {
  if (isMobile.value || !isSidebarTool(tool) || committed.value.expanded === tool)
    return style
  if (isFlyout(tool)) {
    return {
      ...style,
      zIndex: 25,
      justifySelf: 'start',
      marginLeft: RAIL_OFFSET,
      width: `calc(${SIDE_WIDTH} - ${RAIL_OFFSET})`,
      maxWidth: 'calc(100vw - 4rem)',
      height: '100%',
      boxShadow: '0 14px 40px -8px rgb(0 0 0 / 0.55), 0 0 0 1px rgb(100 116 139 / 0.4)',
    }
  }
  if (committed.value.railed)
    return style
  return {
    ...style,
    marginLeft: RAIL_OFFSET,
    ...boxStyle(boxes.value[tool]),
  }
}

/**
 * Desktop: the notification journal sits under the dex, in the right column.
 * Hidden when the dex is enlarged (it then covers the column) or on mobile.
 */
const showNotifications = computed(() =>
  !isMobile.value
  && !!placementOf('dex')
  && committed.value.expanded !== 'dex',
)
watch(showNotifications, (shown) => {
  notifications.desktopPanelShown = shown
}, { immediate: true })

const NOTIFICATIONS_GAP = '0.25rem'
/** Heights of the dex and the journal, which share the right column. */
const rightColumnBoxes = computed(() => computeRightBoxes(
  notifications.panelFolded
    ? 'notifications'
    : notifications.dexFolded
      ? 'dex'
      : null,
  notifications.dexRatio,
  FOLDED_HEIGHT,
  NOTIFICATIONS_GAP,
))

/** The Shlagédex and the journal share the column: a splitter sits between them when both are open. */
const showRightSplitter = computed(() => showNotifications.value && !notifications.panelFolded && !notifications.dexFolded)
const dexFoldable = computed(() => showNotifications.value)

const dexFoldLabel = computed(() => t(notifications.dexFolded ? 'components.layout.GameGrid.unfold' : 'components.layout.GameGrid.fold', { panel: toolMeta.value.dex.title }))

/** Blinks the panel the player has just asked for while it was already open. */
const flashing = ref<string | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | undefined
watch(() => notifications.flash, (flash) => {
  if (!flash)
    return
  flashing.value = null
  nextTick(() => {
    flashing.value = flash.tool
    clearTimeout(flashTimer)
    flashTimer = setTimeout(() => flashing.value = null, 1300)
  })
})

/** Panel style, following the finger while its title bar is dragged. */
function toolStyle(tool: ToolPanelId): CSSProperties {
  const swipe = swipes[tool]
  const style = sidebarStyle(tool, panelStyle(tool))
  if (tool === 'dex' && showNotifications.value)
    Object.assign(style, rightColumnBoxes.value.dex)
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

/** Escape closes the map or the mobile sheet, brings an expanded tool back to its place, or closes a flyout. */
function onToolKeydown(tool: ToolPanelId, event: KeyboardEvent): void {
  if (event.key === 'Escape' && (tool === 'map' || (isMobile.value && layout.sheetOpen))) {
    event.stopPropagation()
    // A card over the map closes first.
    if (tool === 'map' && back.topOverMap) {
      back.topOverMap.onBack()
      return
    }
    closeAction(tool)?.()
    return
  }
  if (event.key === 'Escape' && isFlyout(tool)) {
    event.stopPropagation()
    layout.closeFlyout()
    return
  }
  if (event.key === 'Escape' && committed.value.expanded === tool) {
    event.stopPropagation()
    layout.toggleExpanded(tool)
  }
}

const railItems = computed<RailItem[]>(() => sidebarPanels.value.map(tool => ({
  id: tool,
  title: toolMeta.value[tool].title,
  icon: toolMeta.value[tool].icon ?? '',
  badge: toolMeta.value[tool].badge,
  badgeColor: toolMeta.value[tool].badgeColor,
  clearable: !!toolMeta.value[tool].badgeClick,
  active: committed.value.railed
    ? layout.flyout === tool
    : !layout.sidebar.folded[tool],
  shortcut: tool === 'inventory'
    ? 'I'
    : 'S',
})))

const showSplitter = computed(() =>
  !isMobile.value
  && !committed.value.railed
  && !committed.value.expanded
  && !!placementOf('inventory')
  && !isCovered('inventory')
  && isSplit(sidebarPanels.value, layout.sidebar),
)

/** Mobile: a bottom sheet is open, the game above it closes it on tap. */
const sheetScrim = computed(() => {
  const tool = committed.value.tools[0]
  return isMobile.value && !!tool && tool !== 'map' && committed.value.expanded !== tool
})

/** Title bar click: folds a panel of the deployed sidebar. */
function onTitleClick(tool: ToolPanelId): void {
  if (tool === 'dex' && dexFoldable.value) {
    notifications.toggleDexFold()
    return
  }
  if (inDeployedSidebar(tool) && sidebarPanels.value.length === 2)
    layout.foldSidebarTool(tool)
}

const draggingSplit = ref(false)
function onSplitPointerDown(event: PointerEvent): void {
  const handle = event.currentTarget as HTMLElement
  const area = handle.parentElement
  if (!area)
    return
  event.preventDefault()
  handle.setPointerCapture(event.pointerId)
  draggingSplit.value = true
  const rect = area.getBoundingClientRect()
  const ratioAt = (y: number) => Math.min(0.96, Math.max(0.04, (y - rect.top) / rect.height))
  const move = (e: PointerEvent) => layout.setSidebarRatio(ratioAt(e.clientY))
  const up = (e: PointerEvent) => {
    handle.removeEventListener('pointermove', move)
    handle.removeEventListener('pointerup', up)
    handle.removeEventListener('pointercancel', up)
    draggingSplit.value = false
    layout.commitSidebarRatio(ratioAt(e.clientY))
  }
  handle.addEventListener('pointermove', move)
  handle.addEventListener('pointerup', up)
  handle.addEventListener('pointercancel', up)
}
function onRightSplitPointerDown(event: PointerEvent): void {
  const handle = event.currentTarget as HTMLElement
  const area = handle.parentElement
  if (!area)
    return
  event.preventDefault()
  handle.setPointerCapture(event.pointerId)
  draggingSplit.value = true
  const rect = area.getBoundingClientRect()
  const ratioAt = (y: number) => Math.min(0.96, Math.max(0.04, (y - rect.top) / rect.height))
  const move = (e: PointerEvent) => notifications.setDexRatio(ratioAt(e.clientY))
  const up = (e: PointerEvent) => {
    handle.removeEventListener('pointermove', move)
    handle.removeEventListener('pointerup', up)
    handle.removeEventListener('pointercancel', up)
    draggingSplit.value = false
    notifications.commitDexRatio(ratioAt(e.clientY))
  }
  handle.addEventListener('pointermove', move)
  handle.addEventListener('pointerup', up)
  handle.addEventListener('pointercancel', up)
}
function onRightSplitKeydown(event: KeyboardEvent): void {
  const step = event.key === 'ArrowUp'
    ? -0.05
    : event.key === 'ArrowDown'
      ? 0.05
      : 0
  if (!step)
    return
  event.preventDefault()
  notifications.setDexRatio(notifications.dexRatio + step)
}
function onSplitKeydown(event: KeyboardEvent): void {
  const step = event.key === 'ArrowUp'
    ? -0.05
    : event.key === 'ArrowDown'
      ? 0.05
      : 0
  if (!step)
    return
  event.preventDefault()
  layout.setSidebarRatio(Math.min(0.8, Math.max(0.2, layout.sidebar.ratio + step)))
}

// A flyout closes when the player clicks anywhere else.
useEventListener('pointerdown', (event) => {
  if (!layout.flyout)
    return
  const target = event.target as HTMLElement | null
  if (target?.closest('[data-sidebar-flyout], [data-sidebar-rail]'))
    return
  layout.closeFlyout()
})

// Shortcuts: I inventory, S achievements, M map, [ reduces or deploys the column.
const keyboardCapture = useKeyboardCaptureStore()
useEventListener('keydown', (event) => {
  if (isMobile.value || keyboardCapture.capturing || event.defaultPrevented || event.metaKey || event.repeat)
    return
  const target = event.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable))
    return
  // "[" needs AltGr on some keyboards, so modifiers are only refused for letters.
  if (event.key === '[' && layout.sidebarTools.length) {
    event.preventDefault()
    layout.toggleRail()
    return
  }
  if (event.ctrlKey || event.altKey)
    return
  // Escape closes the map wherever the focus is (the panel's own keydown only hears it from inside).
  if (event.key === 'Escape' && layout.mapOpen && !document.querySelector('[role="dialog"], dialog[open]')) {
    if (back.topOverMap) {
      back.topOverMap.onBack()
      return
    }
    layout.closeMap()
    return
  }
  const key = event.key.toLowerCase()
  if (key === 'm' && (layout.mapOpen || ui.displayZonePanel))
    layout.toggleMap()
  else if (key === 'i')
    layout.toggleSidebarTool('inventory')
  else if (key === 's')
    layout.toggleSidebarTool('achievements')
})
</script>

<template>
  <div class="layout-stage h-full w-full select-none overflow-hidden p-1" :class="{ 'layout-dragging': draggingSplit }" :style="gridStyle">
    <SidebarRail
      v-if="!isMobile && placementOf('rail')"
      class="layout-panel"
      :class="{ 'layout-covered': isCovered('rail') }"
      :style="{ ...panelStyle('rail'), width: RAIL_WIDTH, justifySelf: 'start' }"
      :inert="isCovered('rail') || undefined"
      data-sidebar-rail
      :items="railItems"
      :railed="committed.railed"
      :label="t('components.layout.GameGrid.railLabel')"
      :toggle-label="committed.railed ? t('components.layout.GameGrid.railExpand') : t('components.layout.GameGrid.railCollapse')"
      @select="layout.toggleSidebarTool($event)"
      @toggle="layout.toggleRail()"
      @clear="toolMeta[$event].badgeClick?.()"
    />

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
        v-show="isToolVisible(tool)"
        :title-clickable="(inDeployedSidebar(tool) && sidebarPanels.length === 2) || (tool === 'dex' && dexFoldable)"
        :data-sidebar-flyout="isFlyout(tool) || undefined"
        :title="tool === 'map' && !isMobile ? undefined : toolMeta[tool].title"
        :collapsible="false"
        :is-locked="toolMeta[tool].locked"
        :badge="toolMeta[tool].badge"
        :badge-color="toolMeta[tool].badgeColor"
        :badge-click="toolMeta[tool].badgeClick"
        class="layout-panel"
        :class="{
          'layout-covered': isCovered(tool),
          'layout-folded': (inDeployedSidebar(tool) && sidebarPanels.length === 2 && layout.sidebar.folded[tool as SidebarTool]) || (tool === 'dex' && dexFoldable && notifications.dexFolded),
          'layout-flash': flashing === tool,
          'layout-raised': placementOf(tool)?.layer === 'expanded',
          'layout-sheet': isMobile && tool !== 'map' && committed.expanded !== tool,
        }"
        :style="toolStyle(tool)"
        :handle="handleOf(tool)"
        :inert="isCovered(tool) || undefined"
        role="region"
        :aria-label="toolMeta[tool].title"
        @keydown="onToolKeydown(tool, $event)"
        @title-click="onTitleClick(tool)"
      >
        <template #icon>
          <IconShlagedex v-if="tool === 'dex'" class="h-4 w-4" />
          <NotificationBell v-else-if="tool === 'notifications'" class="text-base" />
          <div v-else :class="toolMeta[tool].icon" />
        </template>
        <template #actions>
          <template v-if="tool === 'dex' && shlagedex.shlagemons.length">
            <button
              v-tooltip="t('components.layout.GameGrid.dexCountHint')"
              type="button"
              class="h-11 min-w-11 flex items-center justify-center rounded px-1 text-xs text-gray-600 font-mono tabular-nums transition-colors -my-2 hover:bg-gray-100 dark:text-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800"
              :aria-label="t('components.layout.GameGrid.dexCount', { owned: shlagedex.shlagemons.length, total: allShlagemons.length })"
              @click.stop="dexMissing.open()"
            >
              {{ shlagedex.shlagemons.length }} / {{ allShlagemons.length }}
            </button>
          </template>
          <button
            v-if="isMobile && tool !== 'map'"
            v-tooltip="toolAction(tool).label"
            type="button"
            class="panel-action relative h-8 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800 dark:hover:text-white"
            :aria-label="toolAction(tool).label"
            :aria-expanded="committed.expanded === tool"
            @click.stop="layout.toggleExpanded(tool)"
          >
            <div :class="toolAction(tool).icon" aria-hidden="true" />
          </button>
          <button
            v-if="tool === 'dex' && dexFoldable"
            v-tooltip="dexFoldLabel"
            type="button"
            class="panel-action relative h-8 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800 dark:hover:text-white"
            :aria-label="dexFoldLabel"
            :aria-expanded="!notifications.dexFolded"
            @pointerdown.stop
            @click.stop="notifications.toggleDexFold()"
          >
            <div :class="notifications.dexFolded ? 'i-carbon-chevron-down' : 'i-carbon-chevron-up'" aria-hidden="true" />
          </button>
          <button
            v-if="inDeployedSidebar(tool) && sidebarPanels.length === 2"
            v-tooltip="foldAction(tool).label"
            type="button"
            class="panel-action relative h-8 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800 dark:hover:text-white"
            :aria-label="foldAction(tool).label"
            :aria-expanded="!foldAction(tool).folded"
            @pointerdown.stop
            @click.stop="layout.foldSidebarTool(tool)"
          >
            <div :class="foldAction(tool).icon" aria-hidden="true" />
          </button>
          <UiCloseButton
            v-if="closeAction(tool)"
            :label="closeLabel(tool)"
            @click="closeAction(tool)?.()"
          />
        </template>
        <component :is="toolMeta[tool].component" v-if="tool !== 'dex' || shlagedex.shlagemons.length" />
      </UiPanelWrapper>
    </template>

    <UiPanelWrapper
      v-if="showNotifications"
      :collapsible="false"
      title-clickable
      :title="t('components.notification.Panel.title')"
      :badge="notifications.unreadCount"
      class="layout-panel"
      :class="{ 'layout-covered': isCovered('dex'), 'layout-folded': notifications.panelFolded }"
      :style="{ ...panelStyle('dex'), ...rightColumnBoxes.notifications }"
      :inert="isCovered('dex') || undefined"
      role="region"
      :aria-label="t('components.notification.Panel.title')"
      @title-click="notifications.toggleFold()"
    >
      <template #icon>
        <NotificationBell class="text-base" />
      </template>
      <template #actions>
        <button
          v-if="notifications.unreadCount"
          v-tooltip="t('components.notification.Panel.markAllRead')"
          type="button"
          class="panel-action relative h-8 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800 dark:hover:text-white"
          :aria-label="t('components.notification.Panel.markAllRead')"
          @pointerdown.stop
          @click.stop="notifications.markAllRead()"
        >
          <div class="i-carbon-checkmark" aria-hidden="true" />
        </button>
        <button
          v-tooltip="notifications.panelFolded ? t('components.layout.GameGrid.unfold', { panel: t('components.notification.Panel.title') }) : t('components.layout.GameGrid.fold', { panel: t('components.notification.Panel.title') })"
          type="button"
          class="panel-action relative h-8 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800 dark:hover:text-white"
          :aria-label="notifications.panelFolded ? t('components.layout.GameGrid.unfold', { panel: t('components.notification.Panel.title') }) : t('components.layout.GameGrid.fold', { panel: t('components.notification.Panel.title') })"
          :aria-expanded="!notifications.panelFolded"
          @pointerdown.stop
          @click.stop="notifications.toggleFold()"
        >
          <div :class="notifications.panelFolded ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'" aria-hidden="true" />
        </button>
      </template>
      <NotificationPanel />
    </UiPanelWrapper>

    <div
      v-if="showRightSplitter"
      class="layout-split pointer-events-none relative"
      :style="{ ...panelStyle('dex'), zIndex: 5 }"
    >
      <div
        class="layout-split-handle pointer-events-auto absolute left-0 right-0 h-3 cursor-row-resize touch-none"
        :class="{ 'is-dragging': draggingSplit }"
        :style="{ top: `calc(${notifications.dexRatio * 100}% - 0.375rem)` }"
        role="separator"
        aria-orientation="horizontal"
        tabindex="0"
        :aria-label="t('components.layout.GameGrid.resizeHandle')"
        :aria-valuenow="Math.round(notifications.dexRatio * 100)"
        :aria-valuemin="RIGHT_MIN_RATIO * 100"
        :aria-valuemax="RIGHT_MAX_RATIO * 100"
        @pointerdown="onRightSplitPointerDown"
        @dblclick="notifications.resetDexRatio()"
        @keydown="onRightSplitKeydown"
      />
    </div>

    <div
      v-if="showSplitter"
      class="layout-split pointer-events-none relative"
      :style="{ ...panelStyle('inventory'), zIndex: 5, marginLeft: RAIL_OFFSET }"
    >
      <div
        class="layout-split-handle pointer-events-auto absolute left-0 right-0 h-3 cursor-row-resize touch-none"
        :class="{ 'is-dragging': draggingSplit }"
        :style="{ top: `calc(${layout.sidebar.ratio * 100}% - 0.375rem)` }"
        role="separator"
        aria-orientation="horizontal"
        tabindex="0"
        :aria-label="t('components.layout.GameGrid.resizeHandle')"
        :aria-valuenow="Math.round(layout.sidebar.ratio * 100)"
        aria-valuemin="20"
        aria-valuemax="80"
        @pointerdown="onSplitPointerDown"
        @dblclick="layout.resetSidebarRatio()"
        @keydown="onSplitKeydown"
      />
    </div>

    <!-- Mobile sheet: a tap on the dimmed game above closes it, and does nothing else. -->
    <div
      v-if="sheetScrim"
      class="layout-scrim"
      :style="{ gridArea: placementOf('scene')?.area ?? placementOf('activity')?.area, zIndex: 15 }"
      aria-hidden="true"
      @click="layout.closeTool()"
    />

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

    <LayoutFightStrip
      v-if="placementOf('strip')"
      class="layout-panel layout-strip"
      :style="panelStyle('strip')"
    />

    <BallSelectionModal />
    <InventoryWearableItemModal />
    <MultiExpModal />
    <CroaSettingsModal v-if="resistance.croaUnlocked" v-model="croaModal.open.value" />
    <BeltStatsModal v-if="resistance.beltOwned" v-model="beltModal.open.value" />
    <MultiExpPrincipalChangeModal />
    <ZoneFavoriteLeaveModal />
    <LootboxOpenModal />
    <LootboxManager />
    <BoostModal v-model="boostModal.isVisible" />
    <InventoryOdorElixirEffect />
    <LoginCalendarModal />
    <PcPlayerBilling />
    <ShlagemonEvolutionModal />
    <ShlagemonEvolutionScene />
    <LaboratoryUltraScene />
    <ShlagemonTypeChartModal />
    <ShlagemonTypeInfoModal />
    <ShlagemonWearableEquipModal />
    <ShlagemonDetailModal />
    <ShlagemonUseItemModal />
    <InventoryItemTransferModal />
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
    opacity 300ms ease,
    height 220ms ease;
}

/* A folded panel only shows its title bar: the content must not peek out under it. */
.layout-panel.layout-folded > :deep(:not(:first-child)) {
  visibility: hidden;
  transition: visibility 0s 220ms;
}

.layout-panel.layout-strip {
  /* The round « back to the scene » button sticks out of the strip. */
  position: relative;
  z-index: 6;
  overflow: visible;
}

.layout-dragging .layout-panel {
  transition: none;
}

.layout-split-handle::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 2.5rem;
  height: 0.25rem;
  border-radius: 9999px;
  background: rgb(107 114 128 / 0.55);
  transform: translate(-50%, -50%);
  transition:
    width 150ms ease,
    background-color 150ms ease;
}

.layout-split-handle:hover::after,
.layout-split-handle:focus-visible::after,
.layout-split-handle.is-dragging::after {
  width: 3.5rem;
  background: rgb(45 212 191);
}

/* Icon only, 32 px tall: the touch target grows to 44 px without growing the title bar. */
.panel-action::after {
  content: '';
  position: absolute;
  inset: -0.375rem -0.125rem;
}

.layout-raised {
  box-shadow:
    0 10px 30px -10px rgb(15 23 42 / 0.45),
    0 2px 6px rgb(15 23 42 / 0.15);
}

.layout-scrim {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

/* The sheet rises from the bottom edge. */
.layout-sheet {
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
  box-shadow:
    0 -12px 32px -12px rgb(15 23 42 / 0.5),
    0 -1px 0 rgb(100 116 139 / 0.25);
}

/* The panel the player asked for is already open: it blinks to show where it is. */
.layout-flash {
  animation: layout-flash 1.2s ease-out;
}

@keyframes layout-flash {
  0%,
  45% {
    box-shadow:
      0 0 0 3px rgb(45 212 191 / 0.95),
      0 0 22px 4px rgb(45 212 191 / 0.55);
  }

  22%,
  67% {
    box-shadow: 0 0 0 0 rgb(45 212 191 / 0);
  }

  100% {
    box-shadow: 0 0 0 0 rgb(45 212 191 / 0);
  }
}

html.reduce-motion .layout-flash {
  animation: none;
  box-shadow: 0 0 0 3px rgb(45 212 191 / 0.95);
}

.layout-covered {
  filter: brightness(0.55) saturate(0.8);
  pointer-events: none;
}
</style>
