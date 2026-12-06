/**
 * Whether animations should be reduced.
 *
 * The explicit choice stored in the accessibility settings wins; otherwise the
 * operating system `prefers-reduced-motion` preference is followed.
 *
 * @returns A readonly computed boolean, `true` when motion must be reduced.
 */
export function useReducedMotion() {
  const accessibility = useAccessibilityStore()
  const system = usePreferredReducedMotion()
  return computed(() => accessibility.reduceMotionOverride ?? system.value === 'reduce')
}

/**
 * Mirrors the reduced motion state on `<html>` as the `reduce-motion` class so
 * global CSS (see `styles/animations.css`) can neutralise decorative animations.
 * Call once from the root component.
 */
export function useReducedMotionClass(): void {
  const reduced = useReducedMotion()
  if (typeof document === 'undefined')
    return
  const accessibility = useAccessibilityStore()
  watchEffect(() => {
    const root = document.documentElement.classList
    root.toggle('reduce-motion', reduced.value)
    // L'utilisateur a explicitement réactivé les animations malgré la préférence système.
    root.toggle('reduce-motion-off', accessibility.reduceMotionOverride === false)
  })
}
