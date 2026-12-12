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

  /**
   * Trip on the map when stepping between zones with the arrows: `full`,
   * `fast` (about twice as quick) or `off` (the zone just changes).
   */
  const zoneTravelMode = ref<'full' | 'fast' | 'off'>('full')

  function setAutoHideTooltips(value: boolean) {
    autoHideTooltips.value = value
  }

  function setReduceMotionOverride(value: boolean | null) {
    reduceMotionOverride.value = value
  }

  return {
    autoHideTooltips,
    reduceMotionOverride,
    zoneTravelMode,
    setAutoHideTooltips,
    setReduceMotionOverride,
  }
}, {
  persist: true,
})
