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
   * The startup question about reduced motion has been answered (or dismissed):
   * it is asked only once.
   */
  const reduceMotionAsked = ref(false)

  /**
   * Trip on the map when stepping between zones with the arrows: `full`,
   * `fast` (about twice as quick) or `off` (the zone just changes).
   */
  const zoneTravelMode = ref<'full' | 'fast' | 'off'>('full')

  /** Gestes au mouvement du téléphone (lancer = ball, secousse = attaque). Désactivé par défaut. */
  const motionMode = ref<'off' | 'all' | 'capture' | 'attack'>('off')
  /** Au moins un geste est actif. */
  const motionControls = computed(() => motionMode.value !== 'off')
  /** Le lancer jette la ball. */
  const motionThrowEnabled = computed(() => motionMode.value === 'all' || motionMode.value === 'capture')
  /** La secousse frappe. */
  const motionHitEnabled = computed(() => motionMode.value === 'all' || motionMode.value === 'attack')
  /** Sensibilité des gestes, de 1 (peu) à 5 (très). */
  const motionSensitivity = ref(3)

  function setAutoHideTooltips(value: boolean) {
    autoHideTooltips.value = value
  }

  function setReduceMotionOverride(value: boolean | null) {
    reduceMotionOverride.value = value
  }

  return {
    autoHideTooltips,
    reduceMotionOverride,
    reduceMotionAsked,
    zoneTravelMode,
    motionMode,
    motionControls,
    motionThrowEnabled,
    motionHitEnabled,
    motionSensitivity,
    setAutoHideTooltips,
    setReduceMotionOverride,
  }
}, {
  persist: true,
})
