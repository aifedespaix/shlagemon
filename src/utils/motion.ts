/**
 * Whether motion is currently reduced, read synchronously from the DOM.
 *
 * Mirrors `useReducedMotion` for code that runs imperatively (Web Animations)
 * without a Pinia instance: the accessibility setting is reflected on `<html>`
 * by `useReducedMotionClass` (`reduce-motion` / `reduce-motion-off`), otherwise
 * the system `prefers-reduced-motion` preference is used.
 *
 * @returns `true` when animations must be reduced (always `true` without DOM).
 */
export function isMotionReduced(): boolean {
  if (typeof document === 'undefined')
    return true
  const root = document.documentElement.classList
  if (root.contains('reduce-motion'))
    return true
  if (root.contains('reduce-motion-off'))
    return false
  return typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Plays a short Web Animation on an element, unless motion is reduced or the
 * API is unavailable (SSR, tests). Each call restarts the effect.
 *
 * @param el - Target element.
 * @param keyframes - Keyframes of the effect.
 * @param options - Timing options.
 */
export function playMotion(
  el: Element | null | undefined,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): void {
  const target = el as HTMLElement | null | undefined
  if (!target || typeof target.animate !== 'function' || isMotionReduced())
    return
  target.animate(keyframes, options)
}
