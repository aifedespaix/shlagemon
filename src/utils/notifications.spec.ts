import type { NotificationEntry, NotificationInput } from '~/type/notification'
import { describe, expect, it } from 'vitest'
import { addEntry, daysAgo, filterEntries, groupByDay, MAX_ENTRIES, orderToasts, toastDuration } from '~/utils/notifications'

function input(text: string, extra: Partial<NotificationInput> = {}): NotificationInput {
  return {
    category: 'money',
    level: 0,
    text,
    ...extra,
  }
}

describe('notifications utils', () => {
  it('merges the same message received twice in a row', () => {
    const first = addEntry([], input('+250'), 1000, 1)
    const second = addEntry(first.list, input('+250'), 2000, 2)
    expect(second.merged).toBe(true)
    expect(second.list).toHaveLength(1)
    expect(second.entry.count).toBe(2)
    expect(second.entry.at).toBe(2000)
    expect(second.entry.id).toBe(1)
  })

  it('does not merge after the delay or across categories', () => {
    const first = addEntry([], input('+250'), 1000, 1)
    expect(addEntry(first.list, input('+250'), 1000 + 3 * 60_000, 2).merged).toBe(false)
    expect(addEntry(first.list, input('+250', { category: 'market' }), 1500, 2).merged).toBe(false)
  })

  it('keeps the highest level and the action of a merged message', () => {
    const first = addEntry([], input('x'), 1000, 1)
    const second = addEntry(first.list, input('x', {
      level: 2,
      action: { kind: 'update', label: 'Go' },
    }), 1100, 2)
    expect(second.entry.level).toBe(2)
    expect(second.entry.action?.kind).toBe('update')
  })

  it('caps the journal and keeps pinned lines', () => {
    let list: NotificationEntry[] = []
    for (let i = 1; i <= MAX_ENTRIES + 5; i++) {
      list = addEntry(list, input(`m${i}`), i * 1000, i).list
      if (i === 1)
        list[0].pinned = true
    }
    expect(list).toHaveLength(MAX_ENTRIES)
    expect(list[0].text).toBe('m1')
    expect(list.at(-1)?.text).toBe(`m${MAX_ENTRIES + 5}`)
  })

  it('filters by level, category and text', () => {
    let list: NotificationEntry[] = []
    list = addEntry(list, input('Œuf prêt', { category: 'breeding', level: 2 }), 1, 1).list
    list = addEntry(list, input('+250', { category: 'money', level: 0 }), 2, 2).list
    expect(filterEntries(list, { level: 2, category: null, query: '' })).toHaveLength(1)
    expect(filterEntries(list, { level: null, category: 'money', query: '' })).toHaveLength(1)
    expect(filterEntries(list, { level: null, category: null, query: 'œuf' })).toHaveLength(1)
    expect(filterEntries(list, { level: 2, category: 'money', query: '' })).toHaveLength(0)
  })

  it('groups by day, newest first or oldest first, pinned apart', () => {
    const day = 86_400_000
    const base = new Date(2026, 11, 10, 12).getTime()
    let list: NotificationEntry[] = []
    list = addEntry(list, input('a'), base, 1).list
    list = addEntry(list, input('b'), base + day, 2).list
    list = addEntry(list, input('c'), base + day + 1000, 3).list
    list[0].pinned = true
    const desc = groupByDay(list, false)
    expect(desc.pinned.map(e => e.text)).toEqual(['a'])
    expect(desc.days).toHaveLength(1)
    expect(desc.days[0].entries.map(e => e.text)).toEqual(['c', 'b'])
    list[0].pinned = false
    expect(groupByDay(list, true).days.map(g => g.entries.length)).toEqual([1, 2])
    expect(groupByDay(list, false).days.map(g => g.entries.length)).toEqual([2, 1])
  })

  it('counts days ago', () => {
    const now = new Date(2026, 11, 13, 10).getTime()
    expect(daysAgo(new Date(2026, 11, 13, 1).getTime(), now)).toBe(0)
    expect(daysAgo(new Date(2026, 11, 12, 23).getTime(), now)).toBe(1)
  })

  it('orders toasts by importance then recency and sets durations', () => {
    const list = orderToasts([
      { level: 1 as const, at: 3 },
      { level: 2 as const, at: 1 },
      { level: 1 as const, at: 5 },
    ])
    expect(list.map(t => t.at)).toEqual([1, 5, 3])
    expect(toastDuration(0)).toBeNull()
    expect(toastDuration(2)).toBeGreaterThan(toastDuration(1)!)
  })
})

describe('rightColumnBoxes', () => {
  it('shares the column by ratio when both are open', async () => {
    const { rightColumnBoxes } = await import('./notifications')
    const boxes = rightColumnBoxes(null, 0.5, '2rem', '0.25rem')
    expect(boxes.dex.height).toBe('calc(50% - 0.25rem / 2)')
    expect(boxes.notifications.height).toBe('calc(50% - 0.25rem / 2)')
  })

  it('gives the rest of the column to the open panel', async () => {
    const { rightColumnBoxes } = await import('./notifications')
    const dexFolded = rightColumnBoxes('dex', 0.5, '2rem', '0.25rem')
    expect(dexFolded.dex.height).toBe('2rem')
    expect(dexFolded.notifications.height).toBe('calc(100% - 2rem - 0.25rem)')
    const notifFolded = rightColumnBoxes('notifications', 0.5, '2rem', '0.25rem')
    expect(notifFolded.notifications.height).toBe('2rem')
  })
})
