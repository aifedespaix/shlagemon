import type { NotificationCategory, NotificationEntry, NotificationInput, NotificationLevel } from '~/type/notification'

/** Same message received again within this delay counts as a duplicate. */
export const DUPLICATE_WINDOW_MS = 2 * 60_000
/** Entries kept in the journal. */
export const MAX_ENTRIES = 200

/** Color of each category (hex, readable on light and dark panels). */
export const CATEGORY_META: Record<NotificationCategory, { color: string, icon: string }> = {
  shlagemon: { color: '#8b5cf6', icon: 'i-game-icons:paw-print' },
  breeding: { color: '#f59e0b', icon: 'i-game-icons:egg-clutch' },
  market: { color: '#10b981', icon: 'i-carbon-chart-line-smooth' },
  money: { color: '#0ea5e9', icon: 'i-game-icons:coins' },
  achievement: { color: '#ec4899', icon: 'i-carbon-trophy' },
  combat: { color: '#ef4444', icon: 'i-game-icons:crossed-swords' },
  system: { color: '#64748b', icon: 'i-carbon-settings' },
}

/** Display time of a pop-up, in milliseconds. `null`: no pop-up. */
export function toastDuration(level: NotificationLevel): number | null {
  return level === 2
    ? 9000
    : level === 1
      ? 5000
      : null
}

export interface AddResult {
  list: NotificationEntry[]
  entry: NotificationEntry
  /** The message was merged into an existing line. */
  merged: boolean
}

/**
 * Adds a notification to the journal (oldest first). A message identical to a
 * recent one of the same category is merged: its counter goes up and it moves
 * to the end. The list is cut to {@link MAX_ENTRIES}, pinned lines are kept.
 */
export function addEntry(list: readonly NotificationEntry[], input: NotificationInput, now: number, nextId: number): AddResult {
  const duplicate = list.find(e =>
    e.category === input.category
    && e.text === input.text
    && now - e.at < DUPLICATE_WINDOW_MS,
  )
  if (duplicate) {
    const entry: NotificationEntry = {
      ...duplicate,
      count: duplicate.count + 1,
      at: now,
      read: false,
      level: Math.max(duplicate.level, input.level) as NotificationLevel,
      action: input.action ?? duplicate.action,
    }
    return {
      list: [
        ...list.filter(e => e !== duplicate),
        entry,
      ],
      entry,
      merged: true,
    }
  }
  const entry: NotificationEntry = {
    id: nextId,
    category: input.category,
    level: input.level,
    text: input.text,
    at: now,
    count: 1,
    read: false,
    pinned: false,
    action: input.action,
  }
  let next = [...list, entry]
  while (next.length > MAX_ENTRIES) {
    const index = next.findIndex(e => !e.pinned && e.id !== entry.id)
    if (index === -1)
      break
    next = next.filter((_, i) => i !== index)
  }
  return { list: next, entry, merged: false }
}

export interface EntryFilter {
  level: NotificationLevel | null
  category: NotificationCategory | null
  query: string
}

/** Keeps the entries matching the importance, the category and the search text. */
export function filterEntries(list: readonly NotificationEntry[], filter: EntryFilter): NotificationEntry[] {
  const q = filter.query.trim().toLowerCase()
  return list.filter(e =>
    (filter.level === null || e.level === filter.level)
    && (filter.category === null || e.category === filter.category)
    && (!q || e.text.toLowerCase().includes(q)),
  )
}

/** Day of a timestamp, at local midnight. */
export function dayStart(at: number): number {
  const d = new Date(at)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export interface EntryGroup {
  day: number
  entries: NotificationEntry[]
}

/**
 * Sorts by reception time and groups by local day. Pinned entries come first
 * as their own group (`day` = `null`).
 */
export function groupByDay(list: readonly NotificationEntry[], ascending: boolean): { pinned: NotificationEntry[], days: EntryGroup[] } {
  const sign = ascending
    ? 1
    : -1
  const sorted = [...list].sort((a, b) => sign * (a.at - b.at) || sign * (a.id - b.id))
  const pinned = sorted.filter(e => e.pinned)
  const days: EntryGroup[] = []
  for (const entry of sorted) {
    if (entry.pinned)
      continue
    const day = dayStart(entry.at)
    const last = days[days.length - 1]
    if (last && last.day === day) {
      last.entries.push(entry)
    }
    else {
      days.push({
        day,
        entries: [entry],
      })
    }
  }
  return { pinned, days }
}

/** Whole days between a timestamp and now (0 = today, 1 = yesterday…). */
export function daysAgo(at: number, now: number): number {
  return Math.round((dayStart(now) - dayStart(at)) / 86_400_000)
}

/**
 * Toast order: the most important first, then the most recent.
 */
export function orderToasts<T extends { level: NotificationLevel, at: number }>(toasts: readonly T[]): T[] {
  return [...toasts].sort((a, b) => b.level - a.level || b.at - a.at)
}

/** Split of the right column between the Shlagédex and the journal. */
export const RIGHT_DEFAULT_RATIO = 0.58
export const RIGHT_MIN_RATIO = 0.2
export const RIGHT_MAX_RATIO = 0.8

export interface ColumnBox {
  height: string
  alignSelf: 'start' | 'end'
}

/**
 * Vertical boxes of the Shlagédex and the journal, which share the right
 * column. A folded panel keeps its title bar and the other one takes the rest.
 *
 * @param folded - Panel reduced to its title bar, if any.
 * @param ratio - Share of the height of the Shlagédex when both are open.
 * @param bar - Height of a folded panel.
 * @param gap - Space between the two panels.
 */
export function rightColumnBoxes(folded: 'dex' | 'notifications' | null, ratio: number, bar: string, gap: string): { dex: ColumnBox, notifications: ColumnBox } {
  if (folded === 'notifications') {
    return {
      dex: { height: `calc(100% - ${bar} - ${gap})`, alignSelf: 'start' },
      notifications: { height: bar, alignSelf: 'end' },
    }
  }
  if (folded === 'dex') {
    return {
      dex: { height: bar, alignSelf: 'start' },
      notifications: { height: `calc(100% - ${bar} - ${gap})`, alignSelf: 'end' },
    }
  }
  return {
    dex: { height: `calc(${ratio * 100}% - ${gap} / 2)`, alignSelf: 'start' },
    notifications: { height: `calc(${(1 - ratio) * 100}% - ${gap} / 2)`, alignSelf: 'end' },
  }
}
