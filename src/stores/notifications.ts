import type { ItemCategory } from '~/type/item'
import type { NotificationCategory, NotificationEntry, NotificationInput, NotificationLevel, NotificationPanelTarget } from '~/type/notification'
import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { actionBlockedReason } from '~/utils/notificationActions'
import { addEntry, RIGHT_DEFAULT_RATIO, RIGHT_MAX_RATIO, RIGHT_MIN_RATIO, toastDuration } from '~/utils/notifications'

/** A pop-up on screen, the text and counter come from its journal line. */
export interface ToastState {
  /** Id of the journal line. */
  id: number
  shownAt: number
  /** Display time, in milliseconds. */
  duration: number
}

const MAX_TOASTS = 3
/** A level 0 message popped on purpose (feedback of a button) stays this long. */
const FEEDBACK_MS = 3000

/**
 * Journal of the notifications and the pop-ups that announce them.
 *
 * A message goes to the journal first. It pops up bottom right only while the
 * panel is out of sight (folded, or closed on mobile); when the panel is open,
 * the new line just plays a short "pop" in the list.
 */
export const useNotificationsStore = defineStore('notifications', () => {
  /** Same breakpoint as the layout (`stores/ui.ts`). */
  const isMobile = useMediaQuery('(max-width: 767px)')

  /** Journal, oldest first. */
  const entries = ref<NotificationEntry[]>([])
  const nextId = ref(1)
  /** Categories whose pop-ups are turned off (the journal keeps everything). */
  const muted = ref<Partial<Record<NotificationCategory, boolean>>>({})
  const sortAscending = ref(false)
  /** Journal tools opened under the toolbar (search or filters); null = folded. */
  const toolsSection = ref<'search' | 'filters' | null>(null)
  /** Desktop panel folded to its title bar. */
  const panelFolded = ref(false)
  /** Desktop: Shlagédex (same column) folded to its title bar. Both folded: the column is a strip. */
  const dexFolded = ref(false)
  /** Share of the column height given to the Shlagédex when both are open. */
  const dexRatio = ref(RIGHT_DEFAULT_RATIO)
  /** Panel to blink (the player asked for it while it was already open); `tick` replays the animation. */
  const flash = ref<{ tool: string, tick: number } | null>(null)

  /** Pop-ups on screen. */
  const toasts = ref<ToastState[]>([])
  /** Line that has just arrived while the panel is open (plays the "pop"). */
  const freshId = ref<number | null>(null)
  /** Goes up at each arrival: the bell shakes. */
  const bellTick = ref(0)
  /** Desktop: the panel is on screen (the grid has a place for it). */
  const desktopPanelShown = ref(false)
  /** Mobile: the journal is the open bottom panel (a tool of the navigation bar, like the others). */
  const mobileTab = useMobileTabStore()
  const sheetOpen = computed(() => mobileTab.current === 'notifications')

  const panelVisible = computed(() => isMobile.value
    ? sheetOpen.value
    : desktopPanelShown.value && !panelFolded.value)
  const unreadCount = computed(() => entries.value.filter(e => !e.read).length)

  let freshTimer: ReturnType<typeof setTimeout> | null = null

  function markAllRead() {
    if (entries.value.some(e => !e.read)) {
      entries.value = entries.value.map(e => e.read
        ? e
        : { ...e, read: true })
    }
  }

  function replace(entry: NotificationEntry) {
    entries.value = entries.value.map(e => e.id === entry.id
      ? entry
      : e)
  }

  function playSound(achievement: boolean) {
    try {
      useAudioStore().playSfx(achievement ? 'toast-achievement' : 'toast-default')
    }
    catch {
      // Sound is a bonus: never let it break a notification.
    }
  }

  function showToast(entry: NotificationEntry, input: NotificationInput) {
    const duration = toastDuration(entry.level) ?? FEEDBACK_MS
    const next = toasts.value.filter(t => t.id !== entry.id)
    next.push({
      id: entry.id,
      shownAt: Date.now(),
      duration,
    })
    while (next.length > MAX_TOASTS)
      next.shift()
    toasts.value = next
    playSound(!!input.achievement)
  }

  /**
   * Records a notification. Returns the journal line.
   *
   * @param input - Message, category, importance and optional shortcut.
   */
  function push(input: NotificationInput): NotificationEntry {
    const result = addEntry(entries.value, input, Date.now(), nextId.value)
    if (!result.merged)
      nextId.value++
    entries.value = result.list
    let entry = result.entry
    if (panelVisible.value) {
      entry = { ...entry, read: true }
      replace(entry)
      freshId.value = entry.id
      if (freshTimer)
        clearTimeout(freshTimer)
      freshTimer = setTimeout(() => {
        freshId.value = null
      }, 2300)
    }
    else if (!muted.value[entry.category] && (entry.level >= 1 || input.pop)) {
      showToast(entry, input)
    }
    bellTick.value++
    return entry
  }

  function dismissToast(id: number) {
    toasts.value = toasts.value.filter(t => t.id !== id)
  }

  function clearToasts() {
    toasts.value = []
  }

  function setMuted(category: NotificationCategory, value: boolean) {
    muted.value = { ...muted.value, [category]: value }
    if (value)
      toasts.value = toasts.value.filter(t => entries.value.find(e => e.id === t.id)?.category !== category)
  }

  function togglePinned(id: number) {
    const entry = entries.value.find(e => e.id === id)
    if (entry)
      replace({ ...entry, pinned: !entry.pinned })
  }

  function remove(id: number) {
    entries.value = entries.value.filter(e => e.id !== id)
    dismissToast(id)
  }

  /** Empties the journal, pinned lines stay. */
  function clear() {
    entries.value = entries.value.filter(e => e.pinned)
    toasts.value = []
  }

  function setLevelOf(id: number, level: NotificationLevel) {
    const entry = entries.value.find(e => e.id === id)
    if (entry)
      replace({ ...entry, level })
  }

  function toggleSheet(value = !sheetOpen.value) {
    if (value)
      mobileTab.set('notifications')
    else if (sheetOpen.value)
      mobileTab.set('game')
  }

  // Whoever opens the panel (bar, link, restored tab): the pop-ups give way and the lines are read.
  watch(sheetOpen, (open) => {
    if (open && isMobile.value) {
      clearToasts()
      markAllRead()
    }
  })

  function toggleFold() {
    panelFolded.value = !panelFolded.value
    if (!panelFolded.value) {
      clearToasts()
      markAllRead()
    }
  }

  /** Folds the Shlagédex; an open journal then takes the column. */
  function toggleDexFold() {
    dexFolded.value = !dexFolded.value
    if (dexFolded.value && !panelFolded.value) {
      clearToasts()
      markAllRead()
    }
  }
  /** Puts the whole right column away, or opens it all again. */
  function toggleColumn() {
    const open = dexFolded.value && panelFolded.value
    dexFolded.value = !open
    if (panelFolded.value === open)
      toggleFold()
  }
  function setDexRatio(ratio: number) {
    dexRatio.value = Math.min(RIGHT_MAX_RATIO, Math.max(RIGHT_MIN_RATIO, ratio))
  }
  /** Ends a drag of the splitter: near an edge the nearest panel folds. */
  function commitDexRatio(ratio: number) {
    if (ratio < RIGHT_MIN_RATIO) {
      dexRatio.value = RIGHT_DEFAULT_RATIO
      toggleDexFold()
    }
    else if (ratio > RIGHT_MAX_RATIO) {
      dexRatio.value = RIGHT_DEFAULT_RATIO
      toggleFold()
    }
    else {
      setDexRatio(ratio)
    }
  }
  function resetDexRatio() {
    dexRatio.value = RIGHT_DEFAULT_RATIO
    dexFolded.value = false
    panelFolded.value = false
  }
  function flashPanel(tool: string) {
    flash.value = { tool, tick: (flash.value?.tick ?? 0) + 1 }
  }

  /**
   * Runs the shortcut of a line. Returns whether it could be done; a refusal
   * (fight, trip in progress…) is explained with a short message.
   */
  function runAction(entry: NotificationEntry): boolean {
    const action = entry.action
    if (!action)
      return false
    const reason = actionBlockedReason(action)
    if (reason) {
      push({
        category: 'system',
        level: 0,
        pop: true,
        text: reason,
      })
      return false
    }
    replace({ ...entry, read: true })
    clearToasts()
    if (action.kind === 'open')
      return openPanel(action.target, action.tab, action.ref)
    const ok = useKingShortcutStore().goTo(action.zoneId)
    if (!ok) {
      push({
        category: 'system',
        level: 0,
        pop: true,
        text: i18n.global.t('stores.notifications.travelBlocked'),
      })
    }
    else if (isMobile.value) {
      toggleSheet(false)
    }
    return ok
  }

  function openPanel(target: NotificationPanelTarget, tab?: string, itemRef?: string): boolean {
    if (target === 'lootbox' || target === 'boost' || target === 'multiExp') {
      if (isMobile.value)
        toggleSheet(false)
      if (target === 'lootbox')
        useLootBoxManagerStore().open()
      else if (target === 'boost')
        useBoostModalStore().open()
      else
        useMultiExpModalStore().open()
      return true
    }
    if (target === 'stats') {
      if (isMobile.value)
        toggleSheet(false)
      useStatsStore().open()
      return true
    }
    if (target === 'shlagemon') {
      const mon = useShlagedexStore().shlagemons.find(m => m.id === itemRef)
      if (!mon)
        return false
      if (isMobile.value)
        toggleSheet(false)
      useDexDetailModalStore().open(mon)
      return true
    }
    if (target === 'achievements' && itemRef)
      useAchievementFocusStore().request(itemRef)
    const layout = useLayoutStore()
    if (target === 'inventory' && tab) {
      // Show the right tab: the search would hide it, so it is cleared.
      const filter = useInventoryFilterStore()
      filter.search = ''
      filter.category = tab as ItemCategory
    }
    if (isMobile.value) {
      toggleSheet(false)
      if (target === 'map')
        return layout.openMap()
      useMobileTabStore().set(target)
      return true
    }
    if (target === 'map') {
      const already = layout.mapOpen
      const ok = layout.openMap()
      if (ok && already)
        flashPanel('map')
      return ok
    }
    if (target === 'dex') {
      if (dexFolded.value)
        toggleDexFold()
      else
        flashPanel('dex')
      return true
    }
    if (layout.sidebar.folded[target])
      layout.foldSidebarTool(target)
    else
      flashPanel(target)
    return true
  }

  return {
    entries,
    nextId,
    muted,
    sortAscending,
    toolsSection,
    panelFolded,
    dexFolded,
    dexRatio,
    flash,
    toasts,
    freshId,
    bellTick,
    desktopPanelShown,
    sheetOpen,
    panelVisible,
    unreadCount,
    push,
    markAllRead,
    dismissToast,
    clearToasts,
    setMuted,
    togglePinned,
    remove,
    clear,
    setLevelOf,
    toggleSheet,
    toggleFold,
    toggleDexFold,
    toggleColumn,
    setDexRatio,
    commitDexRatio,
    resetDexRatio,
    flashPanel,
    runAction,
  }
}, {
  persist: {
    pick: [
      'entries',
      'nextId',
      'muted',
      'sortAscending',
      'toolsSection',
      'panelFolded',
      'dexFolded',
      'dexRatio',
    ],
  },
})
