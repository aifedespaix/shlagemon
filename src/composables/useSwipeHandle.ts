import { HAPTIC, vibrate } from '~/utils/haptics'

export type SwipeDirection = 'up' | 'down'

export interface SwipeHandleOptions {
  /** Distance in pixels after which a release triggers the action. */
  threshold?: number
  /** Whether the gesture is currently enabled. */
  enabled: () => boolean
  /** Directions that make sense in the current state. */
  allowed: () => readonly SwipeDirection[]
  /** Called on release past the threshold. */
  onSwipe: (direction: SwipeDirection) => void
  /** Vibration played on validation; defaults to the usual double tick. */
  commitHaptic?: (direction: SwipeDirection) => number | readonly number[]
}

/**
 * Vertical drag on a handle (a panel title bar): exposes the finger offset
 * for a visual feedback, and vibrates when the threshold is crossed.
 */
export function useSwipeHandle(options: SwipeHandleOptions) {
  const threshold = options.threshold ?? 56
  const offset = ref(0)
  const dragging = ref(false)
  let startY = 0
  let pointerId: number | null = null
  let armed = false

  const armedDirection = computed<SwipeDirection | null>(() => {
    if (!dragging.value || Math.abs(offset.value) < threshold)
      return null
    const direction: SwipeDirection = offset.value < 0
      ? 'up'
      : 'down'
    return options.allowed().includes(direction)
      ? direction
      : null
  })

  function reset(): void {
    dragging.value = false
    offset.value = 0
    pointerId = null
    armed = false
  }

  function onPointerDown(event: PointerEvent): void {
    if (!options.enabled() || event.pointerType === 'mouse' || pointerId !== null)
      return
    if ((event.target as HTMLElement).closest('button, a, input'))
      return
    pointerId = event.pointerId
    startY = event.clientY
    ;(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
    dragging.value = true
    vibrate(HAPTIC.tick)
  }

  function onPointerMove(event: PointerEvent): void {
    if (event.pointerId !== pointerId)
      return
    const allowed = options.allowed()
    let dy = event.clientY - startY
    // Moving towards a direction that does nothing only resists.
    if ((dy < 0 && !allowed.includes('up')) || (dy > 0 && !allowed.includes('down')))
      dy *= 0.2
    offset.value = dy
    const nowArmed = armedDirection.value !== null
    if (nowArmed !== armed) {
      armed = nowArmed
      vibrate(HAPTIC.tick)
    }
  }

  function onPointerUp(event: PointerEvent): void {
    if (event.pointerId !== pointerId)
      return
    const direction = armedDirection.value
    reset()
    if (direction) {
      vibrate(options.commitHaptic?.(direction) ?? HAPTIC.commit)
      options.onSwipe(direction)
    }
  }

  function onPointerCancel(event: PointerEvent): void {
    if (event.pointerId === pointerId)
      reset()
  }

  return {
    offset,
    dragging,
    armedDirection,
    threshold,
    handlers: {
      onPointerdown: onPointerDown,
      onPointermove: onPointerMove,
      onPointerup: onPointerUp,
      onPointercancel: onPointerCancel,
    },
  }
}
