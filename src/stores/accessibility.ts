import { defineStore } from 'pinia'

/**
 * Accessibility preferences controlling optional UI behaviours.
 */
export const useAccessibilityStore = defineStore('accessibility', () => {
  /**
   * Whether tooltips automatically close after a delay.
   * Defaults to true for classic behaviour.
   */
  const autoHideTooltips = ref(true)

  /**
   * Manual override for reduced motion.
   * `null` follows the operating system preference (`prefers-reduced-motion`).
   */
  const reduceMotionOverride = ref<boolean | null>(null)

  /** Whether a short map card shows the trip when stepping between zones. */
  const zoneTravelAnimation = ref(true)

  function setAutoHideTooltips(value: boolean) {
    autoHideTooltips.value = value
  }

  function setReduceMotionOverride(value: boolean | null) {
    reduceMotionOverride.value = value
  }

  return {
    autoHideTooltips,
    reduceMotionOverride,
    zoneTravelAnimation,
    setAutoHideTooltips,
    setReduceMotionOverride,
  }
}, {
  persist: true,
})
