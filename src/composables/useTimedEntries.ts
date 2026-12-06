/** An entry that lives for a fixed duration. */
export interface TimedEntry {
  readonly id: number
}

/**
 * Keeps a short-lived list of entries (hit pops, rewards…): each pushed entry
 * is removed automatically after `lifetimeMs`. The list is capped so that
 * click spam never piles up DOM nodes.
 *
 * @param lifetimeMs - How long each entry stays, in milliseconds.
 * @param max - Maximum number of simultaneous entries (oldest dropped first).
 */
export function useTimedEntries<T extends object>(lifetimeMs: number, max = 8) {
  const entries = shallowRef<(T & TimedEntry)[]>([])
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let idCounter = 0

  function remove(id: number) {
    entries.value = entries.value.filter(e => e.id !== id)
  }

  /** Add an entry; returns its id. */
  function push(data: T): number {
    const id = ++idCounter
    const next = [
      ...entries.value,
      { ...data, id },
    ]
    entries.value = next.length > max
      ? next.slice(next.length - max)
      : next
    const timer = setTimeout(() => {
      timers.delete(timer)
      remove(id)
    }, lifetimeMs)
    timers.add(timer)
    return id
  }

  /** Remove every entry and pending timer. */
  function clear() {
    timers.forEach(clearTimeout)
    timers.clear()
    entries.value = []
  }

  if (getCurrentScope())
    onScopeDispose(clear)

  return {
    entries: readonly(entries),
    push,
    clear,
  } as const
}
