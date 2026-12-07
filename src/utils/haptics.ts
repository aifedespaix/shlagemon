/** Short vibration patterns, in milliseconds. */
export const HAPTIC = {
  tick: 8,
  commit: [14, 30, 14],
  /** Closing a panel: one long, heavy pulse, distinct from the double tick. */
  close: [30, 40, 10],
} as const satisfies Record<string, number | number[]>

/** Vibrates when the device supports it; does nothing otherwise. */
export function vibrate(pattern: number | readonly number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function')
    return
  try {
    navigator.vibrate(pattern as number | number[])
  }
  catch {
    // Vibration may be refused by the browser: it is only a bonus.
  }
}
