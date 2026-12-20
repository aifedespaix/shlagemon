import type { BackAction, BackContext } from '~/utils/backNavigation'
import { toast } from '~/modules/toast'
import { buildGuardState, isGuardState, resolveBack } from '~/utils/backNavigation'
import { localizedPath } from '~/utils/localized-path'

/**
 * « Back » by layers (mobile gesture, browser button, `history.back()`).
 *
 * One guard entry is kept above the game in the history. Going back pops it:
 * the top layer is closed (modal, tool, map, activity, village), the guard is
 * pushed again, and the game never moves. Only in a wild zone with nothing open
 * does it ask « back to the main menu? ». The guard is pushed after the first
 * interaction, as browsers skip entries added without any.
 *
 * On desktop, `Escape` closes an activity the same way.
 *
 * @returns `leave`, to call once the quit confirmation is accepted.
 */
export function useBackNavigation() {
  const layout = useLayoutStore()
  const mainPanel = useMainPanelStore()
  const arena = useArenaStore()
  const zone = useZoneStore()
  const dialog = useDialogStore()
  const travel = useZoneTravelStore()
  const mini = useMiniGameStore()
  const back = useBackNavigationStore()
  const stepper = useZoneStepper()
  const keyboardCapture = useKeyboardCaptureStore()
  const router = useRouter()
  const { locale, t } = useI18n()

  /** Top-most open `<dialog>`, if any. */
  function openDialog(): HTMLDialogElement | null {
    if (typeof document === 'undefined')
      return null
    const all = document.querySelectorAll<HTMLDialogElement>('dialog[open]:not(.closing)')
    return all.length
      ? all[all.length - 1]
      : null
  }

  function context(): BackContext {
    return {
      modalOpen: !!openDialog(),
      storyDialog: dialog.isDialogVisible,
      flyout: !!layout.flyout,
      mapOpen: layout.mapOpen,
      mapCard: !!back.topOverMap,
      sheetOpen: layout.sheetOpen,
      expandedTool: !!layout.expanded,
      layer: !!back.top,
      activity: mainPanel.activity,
      arenaFighting: arena.inBattle,
      scene: mainPanel.scene,
      inVillage: zone.current.type === 'village' && !!zone.current.attachedTo,
      traveling: travel.active,
    }
  }

  /** Asks the top `<dialog>` to cancel, like `Escape` would (animated for UiModal). */
  function closeTopDialog(): void {
    const el = openDialog()
    if (!el)
      return
    const cancel = new Event('cancel', { cancelable: true })
    el.dispatchEvent(cancel)
    if (!cancel.defaultPrevented)
      el.close()
  }

  function leaveActivity(): void {
    if (mainPanel.current === 'miniGame')
      mini.quit()
    if (mainPanel.current === 'arena')
      arena.reset()
    mainPanel.reset()
  }

  function perform(action: BackAction): void {
    switch (action) {
      case 'close-modal':
        closeTopDialog()
        break
      case 'close-flyout':
        layout.closeFlyout()
        break
      case 'close-map':
        layout.closeMap()
        break
      case 'close-sheet':
        layout.closeTool()
        break
      case 'collapse-tool':
        layout.collapse()
        break
      case 'layer':
        // Over the map, the card answers; otherwise the top registered layer.
        ;(layout.mapOpen && back.topOverMap
          ? back.topOverMap
          : back.top)?.onBack()
        break
      case 'leave-activity':
        leaveActivity()
        break
      case 'leave-village':
        stepper.leaveVillage()
        break
      case 'blocked-fight':
        toast.info(t('components.layout.QuitConfirm.fightRunning'), { category: 'system', level: 0, pop: true })
        break
      case 'confirm-quit':
        back.confirmOpen = true
        break
      default:
        break
    }
  }

  /** Goes to the main menu: replaces the game entry, so « back » does not come back to it. */
  function leave(): void {
    disarm()
    router.replace(localizedPath('home', locale.value)).catch(() => {})
  }

  let guardPushed = false
  let armed = false

  function pushGuard(): void {
    history.pushState(buildGuardState(history.state), '')
    guardPushed = true
  }

  function disarm(): void {
    armed = false
    guardPushed = false
  }

  function arm(): void {
    if (armed)
      return
    armed = true
    if (isGuardState(history.state))
      guardPushed = true
    else
      pushGuard()
  }

  if (typeof window !== 'undefined') {
    // Browsers ignore history entries added by a page the player never touched.
    for (const type of ['pointerdown', 'keydown', 'touchstart'] as const) {
      useEventListener(window, type, arm, { once: true, passive: true })
    }

    useEventListener(window, 'popstate', (event: PopStateEvent) => {
      if (!armed)
        return
      if (isGuardState(event.state)) {
        guardPushed = true
        return
      }
      if (!guardPushed)
        return
      // The guard was popped: handle the layer, then stand guard again.
      guardPushed = false
      perform(resolveBack(context()))
      if (armed)
        pushGuard()
    })

    // Escape closes an activity on desktop (the map, flyouts and tools have their own handlers).
    useEventListener(window, 'keydown', (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || keyboardCapture.capturing)
        return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable))
        return
      const action = resolveBack(context())
      if (action === 'leave-activity' || action === 'layer')
        perform(action)
    })
  }

  return { leave, perform, context }
}
