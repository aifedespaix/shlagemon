import type { ActivityContent, LayoutBreakpoint, LayoutScene, ScenePanel, ToolPanelId } from '~/type/layout'
import type { SidebarState, SidebarTool } from '~/utils/sidebarLayout'
import { defineStore } from 'pinia'
import { DEFAULT_RATIO, defaultSidebarState, hasFullHeight, normalizeSidebarState, SIDEBAR_TOOLS, snapRatio, toggleFold, toggleFullHeight } from '~/utils/sidebarLayout'

/**
 * Describes what the game screen shows, for the three layer layout.
 *
 * It gathers the state spread across the main panel, the dialogs, the mobile
 * tabs and the unlocked features into one {@link LayoutScene}, which
 * `computeLayoutGrid` turns into grid placements. It also owns the expanded
 * tool panel and restores the mobile bottom tool when an activity closes.
 */
export const useLayoutStore = defineStore('layout', () => {
  const ui = useUIStore()
  const mobile = useMobileTabStore()
  const mainPanel = useMainPanelStore()
  const dialog = useDialogStore()
  const shlagedex = useShlagedexStore()
  const arena = useArenaStore()
  const lock = useFeatureLockStore()
  const gameState = useGameStateStore()

  /** Tool enlarged on request of the player. */
  const expandedTool = ref<ToolPanelId | null>(null)

  /** Desktop: whether the map replaces the scene in the center. Mobile uses its `zones` tab. */
  const desktopMap = ref(false)

  /**
   * Why the map cannot be opened right now, `null` when it can. The map is the
   * way to travel far: it stays shut during a trainer, king or arena fight.
   */
  const mapBlocker = computed<'locked' | 'dialog' | 'fight' | null>(() => {
    if (arena.inBattle || mainPanel.current === 'trainerBattle' || mainPanel.current === 'arena')
      return 'fight'
    if (lock.areZonesLocked || !gameState.hasPokemon)
      return 'locked'
    if (dialog.isDialogVisible)
      return 'dialog'
    return null
  })
  const canOpenMap = computed(() => mapBlocker.value === null)

  const breakpoint = computed<LayoutBreakpoint>(() => ui.isMobile ? 'mobile' : 'desktop')

  /** Tool selected in the mobile navigation bar. */
  const mobileTool = computed<ToolPanelId | null>(() => {
    switch (mobile.current) {
      case 'zones':
        return 'map'
      case 'inventory':
        return 'inventory'
      case 'dex':
        return shlagedex.shlagemons.length ? 'dex' : null
      case 'achievements':
        return 'achievements'
      default:
        return null
    }
  })

  /** Visible tool panels, in their display order. */
  const tools = computed<ToolPanelId[]>(() => {
    if (ui.isMobile) {
      return mobileTool.value
        ? [mobileTool.value]
        : []
    }
    const list: ToolPanelId[] = []
    if (ui.displayInventory)
      list.push('inventory')
    if (ui.displayAchievements)
      list.push('achievements')
    if (desktopMap.value && canOpenMap.value)
      list.push('map')
    if (ui.displayDex)
      list.push('dex')
    return list
  })

  /** Tool currently shown expanded, if any. */
  const expanded = computed<ToolPanelId | null>(() => {
    const tool = expandedTool.value
    return tool && tools.value.includes(tool)
      ? tool
      : null
  })

  /** Left sidebar state (rail, folded panels, split ratio), remembered between visits. */
  const storedSidebar = useLocalStorage<Partial<SidebarState>>('shlagemon-sidebar', {})
  const sidebar = computed<SidebarState>({
    get: () => normalizeSidebarState(storedSidebar.value, defaultSidebarState(
      typeof window === 'undefined'
        ? 1920
        : window.innerWidth,
      typeof window === 'undefined'
        ? 1080
        : window.innerHeight,
    )),
    set: (value) => { storedSidebar.value = value },
  })
  /** Sidebar tool opened as a flyout over the scene while the column is a rail. */
  const flyout = ref<SidebarTool | null>(null)
  /** Sidebar tools currently available, in display order. */
  const sidebarTools = computed(() => SIDEBAR_TOOLS.filter(tool => tools.value.includes(tool)))
  const railed = computed(() => !ui.isMobile && sidebarTools.value.length > 0 && sidebar.value.rail)
  const openFlyout = computed<SidebarTool | null>(() =>
    railed.value && flyout.value && sidebarTools.value.includes(flyout.value)
      ? flyout.value
      : null,
  )

  /** Content of the activity layer. Story dialogs take priority. */
  const activity = computed<ActivityContent | null>(() =>
    dialog.isDialogVisible ? 'dialog' : mainPanel.activity,
  )

  /** Content of the scene panel. */
  const scene = computed<ScenePanel | null>(() => {
    if (!ui.displayGamePanel)
      return null
    // A battle never runs hidden behind a story dialog: it restarts afterwards.
    if (dialog.isDialogVisible && mainPanel.isBattle)
      return null
    return mainPanel.scene
  })

  /** Whether the player's stats (money, level, balls…) are worth showing in the header. */
  const showInfos = computed(() => ui.displayGamePanel || tools.value.length > 0)

  /** Whether the map is on screen, in place of the scene. */
  const mapOpen = computed(() => tools.value.includes('map'))
  /** Mobile: whether a tool floats over the scene as a bottom sheet. */
  const sheetOpen = computed(() => ui.isMobile && !!mobileTool.value && mobileTool.value !== 'map')

  // The stats now live in the header: the grid no longer reserves a row for them.
  const layoutScene = computed<LayoutScene>(() => ({
    breakpoint: breakpoint.value,
    showInfos: false,
    scene: scene.value,
    activity: activity.value,
    tools: tools.value,
    expanded: expanded.value,
    railed: railed.value,
    // Mobile: one bar at the bottom. Under a sheet or the map it is the recap (fight or
    // village); with the game alone, in a wild fight, it is the zone bar.
    fightStrip: !activity.value && (ui.isMobile
      ? tools.value.length > 0
        ? mainPanel.isBattle || mainPanel.current === 'village'
        : mainPanel.current === 'battle'
      : mapOpen.value && mainPanel.isBattle),
  }))

  /**
   * Expands a tool panel, or brings it back to its place when already expanded.
   *
   * @param tool - Tool panel to toggle.
   */
  function toggleExpanded(tool: ToolPanelId): void {
    expandedTool.value = expanded.value === tool
      ? null
      : tool
  }

  function updateSidebar(next: SidebarState): void {
    sidebar.value = next
  }
  /** Reduces the left column to its rail, or deploys it again. */
  function toggleRail(): void {
    flyout.value = null
    updateSidebar({ ...sidebar.value, rail: !sidebar.value.rail })
  }
  /** Folds a sidebar panel to its title bar, or unfolds it. */
  function foldSidebarTool(tool: SidebarTool): void {
    updateSidebar(toggleFold(sidebar.value, tool))
  }
  /** Gives a sidebar panel the whole height, or restores the shared height. */
  function fullHeightSidebarTool(tool: SidebarTool): void {
    updateSidebar(toggleFullHeight(sidebar.value, tool))
  }
  function isFullHeight(tool: SidebarTool): boolean {
    return hasFullHeight(sidebar.value, tool)
  }
  function setSidebarRatio(ratio: number): void {
    updateSidebar({ ...sidebar.value, ratio })
  }
  /** Ends a splitter drag: near an edge the nearest panel folds. */
  function commitSidebarRatio(ratio: number): void {
    const snapped = snapRatio(ratio)
    const next = { ...sidebar.value, ratio: snapped.ratio }
    updateSidebar(snapped.fold
      ? toggleFold(next, snapped.fold)
      : next)
  }
  function resetSidebarRatio(): void {
    updateSidebar({
      ...sidebar.value,
      ratio: DEFAULT_RATIO,
      folded: { inventory: false, achievements: false },
    })
  }
  /** Rail button: opens the tool as a flyout, or closes it. */
  function toggleFlyout(tool: SidebarTool): void {
    flyout.value = flyout.value === tool
      ? null
      : tool
  }
  function closeFlyout(): void {
    flyout.value = null
  }
  /**
   * Keyboard shortcut of a sidebar tool: toggles its flyout while the column is a rail,
   * folds or unfolds it otherwise.
   */
  function toggleSidebarTool(tool: SidebarTool): void {
    if (ui.isMobile || !sidebarTools.value.includes(tool))
      return
    if (railed.value)
      toggleFlyout(tool)
    else
      foldSidebarTool(tool)
  }
  /**
   * Mobile gamepad button: reopens the last tool over the game, or closes the
   * open tool (sheet or map) to give the whole screen back to the game.
   *
   * @param canOpen - Predicate telling whether the stored tab may be reopened.
   */
  function toggleGameVisibility(canOpen?: Parameters<typeof mobile.toggleGame>[0]): void {
    if (mobile.current === 'game')
      mobile.toggleGame(canOpen)
    else
      closeTool()
  }

  /** Mobile: closes the open tool to leave the game alone (the gamepad can reopen it). */
  function closeTool(): void {
    expandedTool.value = null
    if (mobileTool.value)
      mobile.set('game')
  }

  /**
   * Opens the map in place of the scene, for a long trip.
   *
   * @returns Whether the map could be opened.
   */
  function openMap(): boolean {
    if (!canOpenMap.value)
      return false
    if (ui.isMobile)
      mobile.set('zones')
    else
      desktopMap.value = true
    return true
  }

  /** Closes the map and gives the center back to the scene. */
  function closeMap(): void {
    desktopMap.value = false
    if (mobile.current === 'zones')
      mobile.set('game')
  }

  function toggleMap(): void {
    if (mapOpen.value)
      closeMap()
    else
      openMap()
  }

  /** Back to the game: closes the map, the bottom sheet or the expanded tool. */
  function backToGame(): void {
    if (mapOpen.value)
      closeMap()
    else if (ui.isMobile)
      closeTool()
    else
      collapse()
  }

  /** Brings the expanded tool panel back to its place. */
  function collapse(): void {
    if (expanded.value)
      toggleExpanded(expanded.value)
  }

  // Switching from one bottom tool to another keeps the expanded state on mobile.
  watch(() => mobile.current, () => {
    const keep = ui.isMobile && !!expandedTool.value && !!mobileTool.value
    expandedTool.value = keep
      ? mobileTool.value
      : null
  })
  watch(breakpoint, () => {
    expandedTool.value = null
    flyout.value = null
    closeMap()
  })
  // The map closes as soon as it is no longer allowed (trainer fight, dialog…).
  watch(canOpenMap, (can) => {
    if (!can)
      closeMap()
  })
  // A reload never reopens the map over the game.
  if (mobile.current === 'zones')
    mobile.set('game')
  watch(expanded, () => {
    flyout.value = null
  })

  /**
   * On mobile, an activity takes the whole height: the bottom tool is closed
   * when it opens and reopened when it closes, so the player finds the screen
   * exactly as it was.
   */
  let tabToRestore: typeof mobile.current | null = null
  watch(() => mainPanel.isActivity, (isActivity, wasActivity) => {
    if (isActivity)
      desktopMap.value = false
    if (!ui.isMobile)
      return
    if (isActivity && !wasActivity) {
      tabToRestore = mobile.current === 'game' || mobile.current === 'zones'
        ? null
        : mobile.current
      mobile.set('game')
    }
    else if (!isActivity && wasActivity) {
      if (tabToRestore && mobile.current === 'game')
        mobile.set(tabToRestore)
      tabToRestore = null
    }
  })

  return {
    breakpoint,
    tools,
    expanded,
    activity,
    scene,
    layoutScene,
    showInfos,
    toggleExpanded,
    closeTool,
    mapOpen,
    sheetOpen,
    mapBlocker,
    canOpenMap,
    openMap,
    closeMap,
    toggleMap,
    backToGame,
    toggleGameVisibility,
    collapse,
    sidebar,
    sidebarTools,
    railed,
    flyout: openFlyout,
    toggleRail,
    foldSidebarTool,
    fullHeightSidebarTool,
    isFullHeight,
    setSidebarRatio,
    commitSidebarRatio,
    resetSidebarRatio,
    toggleFlyout,
    closeFlyout,
    toggleSidebarTool,
  }
})
