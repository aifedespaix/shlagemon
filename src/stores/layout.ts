import type { ActivityContent, LayoutBreakpoint, LayoutScene, ScenePanel, ToolPanelId } from '~/type/layout'
import { defineStore } from 'pinia'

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

  /** Tool enlarged on request of the player. */
  const expandedTool = ref<ToolPanelId | null>(null)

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
    if (ui.displayZonePanel)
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
  const showInfos = computed(() => ui.displayGamePanel || ui.displayZonePanel || tools.value.length > 0)

  // The stats now live in the header: the grid no longer reserves a row for them.
  const layoutScene = computed<LayoutScene>(() => ({
    breakpoint: breakpoint.value,
    showInfos: false,
    scene: scene.value,
    activity: activity.value,
    tools: tools.value,
    expanded: expanded.value,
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

  /**
   * Mobile gamepad button: opens the last tool beside the game, or switches the
   * open tool between split (game visible above) and full screen.
   *
   * @param canOpen - Predicate telling whether the stored tab may be reopened.
   */
  function toggleGameVisibility(canOpen?: Parameters<typeof mobile.toggleGame>[0]): void {
    if (mobile.current === 'game')
      mobile.toggleGame(canOpen)
    else if (mobileTool.value)
      toggleExpanded(mobileTool.value)
  }

  /** Mobile: closes the open tool to leave the game alone (the gamepad can reopen it). */
  function closeTool(): void {
    expandedTool.value = null
    if (mobileTool.value)
      mobile.set('game')
  }

  /** Brings the expanded tool panel back to its place. */
  function collapse(): void {
    if (expanded.value)
      toggleExpanded(expanded.value)
  }

  watch(() => mobile.current, () => {
    expandedTool.value = null
  })
  watch(breakpoint, () => {
    expandedTool.value = null
  })

  /**
   * On mobile, an activity takes the whole height: the bottom tool is closed
   * when it opens and reopened when it closes, so the player finds the screen
   * exactly as it was.
   */
  let tabToRestore: typeof mobile.current | null = null
  watch(() => mainPanel.isActivity, (isActivity, wasActivity) => {
    if (!ui.isMobile)
      return
    if (isActivity && !wasActivity) {
      tabToRestore = mobile.current === 'game'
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
    toggleGameVisibility,
    collapse,
  }
})
