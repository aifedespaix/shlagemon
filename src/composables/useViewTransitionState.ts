import type { ShallowRef, WatchSource } from 'vue'
import { isMotionReduced } from '~/utils/motion'

/** View Transitions API, typed locally to stay compatible with older DOM typings. */
interface ViewTransitionDocument {
  startViewTransition: (update: () => Promise<void> | void) => unknown
}

function supportsViewTransitions(doc: Document): doc is Document & ViewTransitionDocument {
  return typeof (doc as Partial<ViewTransitionDocument>).startViewTransition === 'function'
}

/**
 * Mirrors a reactive value, but applies each change inside a View Transition
 * so that the DOM rendered from it animates between its old and new state.
 *
 * Elements carrying a `view-transition-name` morph from their old box to the
 * new one; the others cross-fade. Without View Transitions support, or when
 * motion is reduced, changes are applied immediately.
 *
 * Changes are detected through `key`, so a new object with the same content
 * does not start a transition.
 *
 * @param source - Value to follow.
 * @param key - Serializes the value; a transition runs only when it changes.
 * @param kind - Optional: names the kind of change between two values. It is
 * exposed as `data-layout-change` on `<html>` while the transition runs, so
 * the CSS can adapt the animation.
 * @returns The committed value, to render from.
 */
export function useViewTransitionState<T>(
  source: WatchSource<T>,
  key: (value: T) => string,
  kind?: (from: T, to: T) => string,
  /** When it returns true, the change is applied at once, without a transition. */
  skip?: () => boolean,
): Readonly<ShallowRef<T>> {
  const read = () => toValue(source)
  const committed = shallowRef(read())
  let committedKey = key(committed.value)

  function commit(): void {
    committed.value = read()
    committedKey = key(committed.value)
  }

  watch(() => key(read()), (next) => {
    if (next === committedKey)
      return
    if (typeof document === 'undefined' || !supportsViewTransitions(document) || isMotionReduced() || skip?.()) {
      commit()
      return
    }
    // The callback reads the latest value: when changes chain quickly, an
    // interrupted transition still lands on the right state.
    const root = document.documentElement
    const transition = document.startViewTransition(async () => {
      const previous = committed.value
      commit()
      if (kind)
        root.dataset.layoutChange = kind(previous, committed.value)
      await nextTick()
    }) as { ready?: Promise<unknown>, finished?: Promise<unknown> }
    const clear = () => {
      delete root.dataset.layoutChange
    }
    transition.finished?.then(clear, clear)
    // The browser may give up on the animation (hidden tab, resize, a newer
    // transition): the new state is applied anyway, so there is nothing to report.
    transition.ready?.catch(() => {})
  })

  return committed
}
