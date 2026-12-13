import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useNotificationsStore } from '~/stores/notifications'

describe('notifications store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('pops up a useful message while the panel is out of sight', () => {
    const store = useNotificationsStore()
    store.push({ category: 'breeding', level: 2, text: 'Œuf prêt' })
    expect(store.entries).toHaveLength(1)
    expect(store.toasts).toHaveLength(1)
    expect(store.unreadCount).toBe(1)
  })

  it('does not pop up a trace, unless asked to', () => {
    const store = useNotificationsStore()
    store.push({ category: 'money', level: 0, text: '+250' })
    expect(store.toasts).toHaveLength(0)
    store.push({
      category: 'system',
      level: 0,
      text: 'Copié',
      pop: true,
    })
    expect(store.toasts).toHaveLength(1)
  })

  it('keeps the journal but skips the pop-up of a muted category', () => {
    const store = useNotificationsStore()
    store.setMuted('market', true)
    store.push({ category: 'market', level: 1, text: 'ÉTRC +8 %' })
    expect(store.entries).toHaveLength(1)
    expect(store.toasts).toHaveLength(0)
  })

  it('shows no pop-up while the desktop panel is open, only a fresh mark', () => {
    const store = useNotificationsStore()
    store.desktopPanelShown = true
    store.push({ category: 'shlagemon', level: 1, text: 'Salamiche obtenu' })
    expect(store.toasts).toHaveLength(0)
    expect(store.freshId).toBe(store.entries[0].id)
    expect(store.unreadCount).toBe(0)
  })

  it('pops up again once the panel is folded', () => {
    const store = useNotificationsStore()
    store.desktopPanelShown = true
    store.panelFolded = true
    store.push({ category: 'shlagemon', level: 1, text: 'Salamiche obtenu' })
    expect(store.toasts).toHaveLength(1)
  })

  it('merges duplicates and counts them', () => {
    const store = useNotificationsStore()
    store.push({ category: 'money', level: 1, text: '+250' })
    store.push({ category: 'money', level: 1, text: '+250' })
    expect(store.entries).toHaveLength(1)
    expect(store.entries[0].count).toBe(2)
    expect(store.toasts).toHaveLength(1)
  })

  it('keeps at most three pop-ups', () => {
    const store = useNotificationsStore()
    for (let i = 0; i < 5; i++)
      store.push({ category: 'shlagemon', level: 1, text: `m${i}` })
    expect(store.toasts).toHaveLength(3)
  })

  it('opening the panel clears the pop-ups and marks everything read', () => {
    const store = useNotificationsStore()
    store.push({ category: 'breeding', level: 2, text: 'Œuf prêt' })
    store.toggleFold()
    store.toggleFold()
    expect(store.toasts).toHaveLength(0)
    expect(store.unreadCount).toBe(0)
  })

  it('pins, removes and clears but keeps pinned lines', () => {
    const store = useNotificationsStore()
    store.push({ category: 'money', level: 0, text: 'a' })
    store.push({ category: 'money', level: 0, text: 'b' })
    store.togglePinned(store.entries[0].id)
    store.clear()
    expect(store.entries.map(e => e.text)).toEqual(['a'])
    store.remove(store.entries[0].id)
    expect(store.entries).toHaveLength(0)
  })
})
