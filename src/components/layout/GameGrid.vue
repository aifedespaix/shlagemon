<script setup lang="ts">
import type { Component, CSSProperties } from 'vue'
import type { BadgeColor } from '~/type/badge'
import type { LayoutPanelId, LayoutScene, PanelPlacement, ToolPanelId } from '~/type/layout'
import type { SidebarTool } from '~/utils/sidebarLayout'
import NotificationPanel from '~/components/notification/Panel.vue'
import PanelInventory from '~/components/panel/Inventory.vue'
import PanelMap from '~/components/panel/Map.vue'
import PanelQuestHub from '~/components/panel/QuestHub.vue'
import PanelShlagedex from '~/components/panel/Shlagedex.vue'
import ShlagemonDetailModal from '~/components/shlagemon/DetailModal.vue'
import { useSwipeHandle } from '~/composables/useSwipeHandle'
import { allShlagemons } from '~/data/shlagemons'
import { TOOL_PANELS } from '~/type/layout'
import { HAPTIC } from '~/utils/haptics'
import { computeLayoutGrid } from '~/utils/layoutGrid'
import { RIGHT_MAX_RATIO, RIGHT_MIN_RATIO } from '~/utils/notifications'
import { boxStyle, columnBoxes, FOLD_MS, isColumnCollapsed, isSplit, SIDE_WIDTH, SIDEBAR_TOOLS } from '~/utils/sidebarLayout'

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
const stats = useStatsStore()
onMounted(stats.start)
const missingCount = computed(() => Math.max(0, allShlagemons.length - shlagedex.capturedBaseIds.size))
const quests = useQuests()
const usage = useItemUsageStore()
const resistance = useResistanceStore()
const croaModal = useCroaModal()
const beltModal = useBeltModal()
const visit = useZoneVisitStore()
const zoneStore = useZoneStore()
const ui = useUIStore()
const travel = useZoneTravelStore()
const waves = useVillageFWaves()
// Les adaptations automatiques du Multi-EXP tournent même sans Shlagédex ouvert.
useMultiExpAutoStore()
const notifications = useNotificationsStore()

const committed = useViewTransitionState<LayoutScene>(() => layout.layoutScene, scene => JSON.stringify(scene), (from, to) =>
  // Same scene and activity: only the tools around it changed, the scene is resized.
  from.breakpoint === to.breakpoint && from.scene === to.scene && from.activity === to.activity
    ? 'resize'
    : 'switch', () => travel.active || waves.phase.value !== 'idle' || Date.now() - travel.arrivalAt < 300)
const isMobile = computed(() => committed.value.breakpoint === 'mobile')

/*
 * Side columns. Putting a panel away is not a view transition: the panel itself
 * turns into a title bar or an icon tab, animated by CSS.
 */
const sidebarPanels = computed(() => SIDEBAR_TOOLS.filter(tool => committed.value.tools.includes(tool)))
const rightPanels = computed(() => {
  if (isMobile.value || !committed.value.tools.includes('dex'))
    return []
  return ['dex', 'notifications'] as const
})
const rightFolded = computed(() => ({ dex: notifications.dexFolded, notifications: notifications.panelFolded }))
const collapsed = computed(() => ({
  left: !isMobile.value && isColumnCollapsed(sidebarPanels.value, layout.sidebar.folded),
  right: isColumnCollapsed(rightPanels.value, rightFolded.value),
}))
const leftBoxes = computed(() => columnBoxes(sidebarPanels.value, layout.sidebar.folded, layout.sidebar.ratio))
const rightBoxes = computed(() => columnBoxes(rightPanels.value, rightFolded.value, notifications.dexRatio))
const grid = computed(() => computeLayoutGrid({ ...committed.value, collapsed: collapsed.value }))

/** Panel of a side column, at its place in the column (not enlarged over the others). */
function isSidePanel(tool: ToolPanelId): boolean {
  if (isMobile.value || committed.value.expanded === tool)
    return false
  return tool === 'dex' || isSidebarTool(tool)
}

function isPutAway(tool: ToolPanelId | 'notifications'): boolean {
  if (tool === 'dex' || tool === 'notifications')
    return rightFolded.value[tool]
  return isSidebarTool(tool) && layout.sidebar.folded[tool]
}

/** Whether the panel is an icon tab: its whole column is put away. */
function isTab(tool: ToolPanelId | 'notifications'): boolean {
  if (isMobile.value || committed.value.expanded === tool)
    return false
  if (tool === 'dex' || tool === 'notifications')
    return collapsed.value.right
  return isSidebarTool(tool) && collapsed.value.left
}

function sideClasses(tool: ToolPanelId | 'notifications') {
  const side = !isMobile.value && committed.value.expanded !== tool
    && (tool === 'dex' || tool === 'notifications' || isSidebarTool(tool))
  return {
    'layout-side': side,
    'layout-folded': side && isPutAway(tool),
    'layout-tab': side && isTab(tool),
  }
}

function toggleSidePanel(tool: ToolPanelId | 'notifications'): void {
  if (tool === 'dex')
    notifications.toggleDexFold()
  else if (tool === 'notifications')
    notifications.toggleFold()
  else if (isSidebarTool(tool))
    layout.foldSidebarTool(tool)
}

/** The fold transitions only run while a column is changing shape, never on a window resize. */
const folding = ref(false)
let foldingTimer: ReturnType<typeof setTimeout> | undefined
watch(() => [
  layout.sidebar.folded.inventory,
  layout.sidebar.folded.achievements,
  notifications.dexFolded,
  notifications.panelFolded,
].join(), () => {
  folding.value = true
  clearTimeout(foldingTimer)
  foldingTimer = setTimeout(() => folding.value = false, FOLD_MS + 60)
})

const gridStyle = computed<CSSProperties>(() => ({
  'gridTemplateColumns': grid.value.columns,
  'gridTemplateRows': grid.value.rows,
  '--side-width': SIDE_WIDTH,
  '--fold-duration': `${FOLD_MS}ms`,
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

/** A splitter sits in the cell of a panel: it must not take its view transition name, which has to be unique. */
function splitStyle(id: LayoutPanelId): CSSProperties {
  return {
    ...panelStyle(id),
    viewTransitionName: 'none',
    zIndex: 5,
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
    component: PanelQuestHub,
    locked: lockStore.areAchievementsLocked,
    badge: quests.rewardCount.value,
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
    locked: !lockStore.isShlagedexReadable,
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
 * back to the game alone (like a swipe down on the sheet). Desktop side panels
 * are not closed but put away (see `foldAction`).
 */
function closeAction(tool: ToolPanelId): (() => void) | null {
  if (tool === 'map')
    return () => layout.closeMap()
  if (isMobile.value)
    return () => layout.closeTool()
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

/** Button shown in the title bar of a side panel: the chevron says where the panel goes. */
function foldAction(tool: ToolPanelId | 'notifications') {
  const panel = tool === 'notifications'
    ? t('components.notification.Panel.title')
    : toolMeta.value[tool].title
  const right = tool === 'dex' || tool === 'notifications'
  const present: readonly (ToolPanelId | 'notifications')[] = right ? rightPanels.value : sidebarPanels.value
  const first = present[0] === tool
  if (isPutAway(tool)) {
    return {
      folded: true,
      turn: first ? 180 : 0,
      label: t('components.layout.GameGrid.unfold', { panel }),
    }
  }
  if (present.some(other => other !== tool && !isPutAway(other))) {
    return {
      folded: false,
      turn: first ? 0 : 180,
      label: t('components.layout.GameGrid.fold', { panel }),
    }
  }
  return {
    folded: false,
    turn: right
      ? 90
      : -90,
    label: t('components.layout.GameGrid.foldColumn', { panel }),
  }
}

/** Name of a tab, with its keyboard shortcut. */
function tabLabel(tool: ToolPanelId | 'notifications'): string {
  const panel = tool === 'notifications'
    ? t('components.notification.Panel.title')
    : toolMeta.value[tool].title
  const keys: Partial<Record<ToolPanelId | 'notifications', string>> = {
    inventory: 'I',
    achievements: 'S',
    dex: 'D',
    notifications: 'N',
  }
  return `${t('components.layout.GameGrid.unfold', { panel })} (${keys[tool]})`
}

/** Tooltip of a tab, beside the strip so that it hides neither tab. */
function tabTooltip(tool: ToolPanelId | 'notifications') {
  return {
    content: tabLabel(tool),
    placement: tool === 'dex' || tool === 'notifications'
      ? 'left' as const
      : 'right' as const,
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

/** Whether a tool is currently on screen. */
function isToolVisible(tool: ToolPanelId): boolean {
  return !!placementOf(tool)
}

/** Panels of the side columns take their box from the state of their column. */
function sideStyle(tool: ToolPanelId, style: CSSProperties): CSSProperties {
  if (!isSidePanel(tool))
    return style
  const box = tool === 'dex'
    ? rightBoxes.value.dex
    : leftBoxes.value[tool as SidebarTool]
  return {
    ...style,
    ...boxStyle(box),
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

/** The Shlagédex and the journal share the column: a splitter sits between them when both are open. */
const showRightSplitter = computed(() => showNotifications.value && isSplit(rightPanels.value, rightFolded.value))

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
  const style = sideStyle(tool, panelStyle(tool))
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

/** Escape closes the map or the mobile sheet, or brings an expanded tool back to its place. */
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
  if (event.key === 'Escape' && committed.value.expanded === tool) {
    event.stopPropagation()
    layout.toggleExpanded(tool)
  }
}

const showSplitter = computed(() =>
  !isMobile.value
  && !committed.value.expanded
  && !!placementOf('inventory')
  && !isCovered('inventory')
  && isSplit(sidebarPanels.value, layout.sidebar.folded),
)

/** Mobile: a bottom sheet is open, the game above it closes it on tap. */
const sheetScrim = computed(() => {
  const tool = committed.value.tools[0]
  return isMobile.value && !!tool && tool !== 'map' && committed.value.expanded !== tool
})

/** Title bar click: puts a side panel away, or opens it again. A tab is opened by its own button. */
function onTitleClick(tool: ToolPanelId): void {
  if (isSidePanel(tool) && !isTab(tool))
    toggleSidePanel(tool)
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

// Shortcuts: I inventory, S achievements, D dex, N notifications, M map, [ and ] a whole column.
const keyboardCapture = useKeyboardCaptureStore()
useEventListener('keydown', (event) => {
  if (isMobile.value || keyboardCapture.capturing || event.defaultPrevented || event.metaKey || event.repeat)
    return
  const target = event.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable))
    return
  // "[" needs AltGr on some keyboards, so modifiers are only refused for letters.
  if (event.key === '[' && sidebarPanels.value.length) {
    event.preventDefault()
    layout.toggleSidebar()
    return
  }
  if (event.key === ']' && rightPanels.value.length) {
    event.preventDefault()
    notifications.toggleColumn()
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
  else if (key === 'd' && rightPanels.value.length)
    notifications.toggleDexFold()
  else if (key === 'n' && rightPanels.value.length)
    notifications.toggleFold()
})
// Après le montage : toutes les sauvegardes sont relues, rien n'est accordé à tort.
onMounted(quests.start)
</script>

<template>
  <div class="layout-stage h-full w-full select-none overflow-hidden p-1" :class="{ 'layout-dragging': draggingSplit, 'layout-folding': folding }" :style="gridStyle">
    <!-- Background of the strips: fades in when a column is put away. -->
    <div
      v-if="!isMobile && sidebarPanels.length && placementOf(sidebarPanels[0])"
      class="layout-band"
      :class="{ 'is-shown': collapsed.left, 'layout-covered': isCovered(sidebarPanels[0]) }"
      :style="{ gridArea: placementOf(sidebarPanels[0])?.area }"
      aria-hidden="true"
    />
    <div
      v-if="rightPanels.length && placementOf('dex')"
      class="layout-band"
      :class="{ 'is-shown': collapsed.right, 'layout-covered': isCovered('dex') }"
      :style="{ gridArea: placementOf('dex')?.area }"
      aria-hidden="true"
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
        :title-clickable="isSidePanel(tool)"
        :title="tool === 'map' && !isMobile ? undefined : toolMeta[tool].title"
        :collapsible="false"
        :is-locked="toolMeta[tool].locked"
        :badge="toolMeta[tool].badge"
        :badge-color="toolMeta[tool].badgeColor"
        :badge-click="toolMeta[tool].badgeClick"
        class="layout-panel"
        :class="{
          'layout-covered': isCovered(tool),
          ...sideClasses(tool),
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
        <template #title-extra>
          <span v-if="tool === 'dex' && stats.unlocked && !missingCount" class="ml-1 flex shrink-0 items-center gap-0.5 text-xs text-gray-500 dark:text-gray-400" data-test="dex-complete">
            <span class="i-carbon:checkmark" aria-hidden="true" />
            {{ t('components.layout.GameGrid.complete') }}
          </span>
        </template>
        <template #actions>
          <template v-if="tool === 'dex' && shlagedex.shlagemons.length">
            <button
              v-if="stats.unlocked"
              v-tooltip="t('components.layout.GameGrid.statsHint')"
              type="button"
              class="panel-action relative h-8 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800 dark:hover:text-white"
              :aria-label="t('components.layout.GameGrid.statsHint')"
              data-test="dex-stats"
              @click.stop="stats.open()"
            >
              <span class="i-carbon:chart-column" aria-hidden="true" />
              <span v-if="missingCount" class="absolute right-0.5 top-0 min-w-3.5 rounded-full bg-red-600 px-1 text-[9px] text-white font-bold leading-3.5">{{ missingCount }}</span>
            </button>
            <button
              v-else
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
            v-if="isSidePanel(tool)"
            v-tooltip="foldAction(tool).label"
            type="button"
            class="panel-action relative h-8 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800 dark:hover:text-white"
            :aria-label="foldAction(tool).label"
            :aria-expanded="!foldAction(tool).folded"
            @pointerdown.stop
            @click.stop="toggleSidePanel(tool)"
          >
            <div class="layout-chevron i-carbon-chevron-up" :style="{ transform: `rotate(${foldAction(tool).turn}deg)` }" aria-hidden="true" />
          </button>
          <UiCloseButton
            v-if="closeAction(tool)"
            :label="closeLabel(tool)"
            @click="closeAction(tool)?.()"
          />
        </template>
        <component :is="toolMeta[tool].component" v-if="tool !== 'dex' || shlagedex.shlagemons.length" />
        <template #overlay>
          <button
            v-if="isTab(tool)"
            v-tooltip="tabTooltip(tool)"
            type="button"
            class="layout-tab-button"
            :aria-label="tabLabel(tool)"
            aria-expanded="false"
            @click="toggleSidePanel(tool)"
          />
        </template>
      </UiPanelWrapper>
    </template>

    <UiPanelWrapper
      v-if="showNotifications"
      :collapsible="false"
      title-clickable
      :title="t('components.notification.Panel.title')"
      :badge="notifications.unreadCount"
      class="layout-panel"
      :class="{ 'layout-covered': isCovered('dex'), ...sideClasses('notifications') }"
      :style="{ ...panelStyle('dex'), ...boxStyle(rightBoxes.notifications), viewTransitionName: 'layout-notifications' }"
      :inert="isCovered('dex') || undefined"
      role="region"
      :aria-label="t('components.notification.Panel.title')"
      @title-click="!isTab('notifications') && notifications.toggleFold()"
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
          v-tooltip="foldAction('notifications').label"
          type="button"
          class="panel-action relative h-8 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800 dark:hover:text-white"
          :aria-label="foldAction('notifications').label"
          :aria-expanded="!notifications.panelFolded"
          @pointerdown.stop
          @click.stop="notifications.toggleFold()"
        >
          <div class="layout-chevron i-carbon-chevron-up" :style="{ transform: `rotate(${foldAction('notifications').turn}deg)` }" aria-hidden="true" />
        </button>
      </template>
      <NotificationPanel />
      <template #overlay>
        <button
          v-if="isTab('notifications')"
          v-tooltip="tabTooltip('notifications')"
          type="button"
          class="layout-tab-button"
          :aria-label="tabLabel('notifications')"
          aria-expanded="false"
          @click="notifications.toggleFold()"
        />
      </template>
    </UiPanelWrapper>

    <div
      v-if="showRightSplitter"
      class="layout-split pointer-events-none relative"
      :style="splitStyle('dex')"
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
      :style="splitStyle('inventory')"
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

    <VillageFWaves v-if="placementOf('scene')" :style="{ gridArea: placementOf('scene')?.area }" />

    <LayoutFightStrip
      v-if="placementOf('strip')"
      class="layout-panel layout-strip"
      :style="panelStyle('strip')"
    />

    <BallSelectionModal />
    <InventoryWearableItemModal />
    <CroaSettingsModal v-if="resistance.croaUnlocked" v-model="croaModal.open.value" />
    <BeltStatsModal v-if="resistance.beltOwned" v-model="beltModal.open.value" />
    <MultiExpPrincipalChangeModal />
    <MultiExpOfferModal />
    <ZoneFavoriteLeaveModal />
    <LootboxOpenModal />
    <LootboxManager />
    <BoostModal v-model="boostModal.isVisible" />
    <InventoryOdorElixirEffect />
    <LoginCalendarModal />
    <FestivalHost />
    <PcPlayerBilling />
    <ShlagemonEvolutionModal />
    <ShlagemonEvolutionScene />
    <LaboratoryUltraScene />
    <ShlagemonTypeChartModal />
    <WeatherModal />
    <ShlagemonTypeInfoModal />
    <ShlagemonWearableEquipModal />
    <ShlagemonMissingModal />
    <StatsModal />
    <ComboBookModal />
    <AppeauCaseModal />
    <QuestDetailModal />
    <QuestLeaveModal />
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

/*
 * Side columns. A panel keeps the same element whether open, put away to its
 * title bar or reduced to an icon tab: its box, its icon and its badge move,
 * its content fades. Contents keep the width of the open column, so nothing
 * reflows while the box moves.
 */
.layout-side > :deep(.panel-head),
.layout-side > :deep(.panel-body) {
  min-width: calc(var(--side-width) - 2px);
}

/* A put away panel only shows its title bar: the content must not peek out under it. */
.layout-panel.layout-folded > :deep(.panel-body) {
  visibility: hidden;
  opacity: 0;
  transform: translateY(-0.375rem);
}

.layout-tab {
  border-color: transparent;
  border-radius: 0.625rem;
  background: transparent;
}

.layout-tab > :deep(.panel-head .panel-title) {
  grid-template-columns: minmax(0, 0fr);
  opacity: 0;
}

.layout-tab > :deep(.panel-head > :last-child) {
  visibility: hidden;
  opacity: 0;
}

/* The icon goes to the middle of the tab, the badge to its corner. */
.layout-tab > :deep(.panel-head .panel-icon) {
  color: rgb(var(--brand-ink, 107 114 128));
  transform: translate(0.3125rem, 0.3125rem) scale(1.25);
}

.layout-tab > :deep(.panel-head .panel-badge) {
  transform: translate(-0.375rem, -0.4375rem);
}

/* In a tab the enlarged touch area of the badge would swallow the click that opens the panel. */
.layout-tab > :deep(.panel-head .panel-badge)::after {
  content: none;
}

.layout-tab-button {
  position: absolute;
  inset: 0;
  z-index: 10;
  border-radius: inherit;
  cursor: pointer;
}

.layout-tab-button:hover {
  background: rgb(148 163 184 / 0.18);
}

.layout-tab-button:focus-visible {
  outline: 2px solid rgb(45 212 191);
  outline-offset: -2px;
}

.layout-band {
  border: 1px solid rgb(229 231 235);
  border-radius: 0.5rem;
  background: rgb(255 255 255);
  opacity: 0;
  pointer-events: none;
}

.layout-band.is-shown {
  opacity: 1;
}

.dark .layout-band {
  border-color: rgb(31 41 55);
  background: rgb(17 24 39);
}

/* Motion, only while a column changes shape. Sharp start, soft landing, no bounce. */
.layout-folding {
  transition: grid-template-columns var(--fold-duration) cubic-bezier(0.32, 0.72, 0, 1);
}

.layout-folding .layout-side {
  transition-property: left, top, width, height, border-radius, border-color, background-color, filter;
  transition-duration: var(--fold-duration);
  transition-timing-function: cubic-bezier(0.32, 0.72, 0, 1);
}

.layout-folding .layout-side > :deep(.panel-body) {
  transition:
    opacity calc(var(--fold-duration) * 0.6) ease calc(var(--fold-duration) * 0.2),
    transform var(--fold-duration) cubic-bezier(0.32, 0.72, 0, 1),
    visibility 0s;
}

.layout-folding .layout-folded > :deep(.panel-body) {
  transition:
    opacity calc(var(--fold-duration) * 0.3) ease,
    transform var(--fold-duration) cubic-bezier(0.32, 0.72, 0, 1),
    visibility 0s calc(var(--fold-duration) * 0.3);
}

.layout-folding :deep(.panel-icon),
.layout-folding :deep(.panel-badge),
.layout-folding :deep(.layout-chevron) {
  transition: transform var(--fold-duration) cubic-bezier(0.32, 0.72, 0, 1);
}

.layout-folding :deep(.panel-title) {
  transition:
    grid-template-columns var(--fold-duration) cubic-bezier(0.32, 0.72, 0, 1),
    opacity calc(var(--fold-duration) * 0.45) ease;
}

.layout-folding :deep(.panel-head > :last-child) {
  transition:
    opacity calc(var(--fold-duration) * 0.4) ease,
    visibility 0s;
}

.layout-folding .layout-band {
  transition: opacity calc(var(--fold-duration) * 0.6) ease;
}

.layout-panel.layout-strip {
  /* The round « back to the scene » button sticks out of the strip. */
  position: relative;
  z-index: 6;
  overflow: visible;
}

.layout-dragging .layout-panel {
  transition: none !important;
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
