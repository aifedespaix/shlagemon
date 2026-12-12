/**
 * Number of characters visible after `elapsedMs`, for a text revealed at one
 * character every `msPerChar`. The first character shows immediately.
 * Depends only on real elapsed time, never on how many ticks ran, so a busy
 * main thread delays frames but not the overall reading speed.
 */
export function visibleChars(elapsedMs: number, msPerChar: number, total: number): number {
  if (total <= 0)
    return 0
  if (msPerChar <= 0)
    return total
  return Math.min(total, Math.floor(Math.max(0, elapsedMs) / msPerChar) + 1)
}

/** Minimum delay between two typing sounds, to avoid saturating the audio pool. */
export const TYPING_SFX_MIN_INTERVAL_MS = 55
