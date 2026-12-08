import type { CSSProperties } from 'vue'

/** Sway amplitude and blur for each drunk level (index = level). */
const SWAY = [0, 0.35, 0.7, 1.2] as const
const BLUR_PX = [0, 0, 0, 0.6] as const

/**
 * Visual effect of drinking at the bar, applied to the whole game screen.
 *
 * The screen sways more at each drunk level, and blurs a little once drunk.
 * When motion must be reduced, nothing moves: only a warm vignette shows the
 * player's state.
 *
 * @returns Class and style for the game root, and the vignette opacity.
 */
export function useDrunkEffect() {
  const bar = useBarStore()
  const reduced = useReducedMotion()

  const swaying = computed(() => bar.drunkLevel > 0 && !reduced.value)

  const rootClass = computed(() => swaying.value ? 'drunk-sway' : undefined)
  const rootStyle = computed<CSSProperties | undefined>(() => swaying.value
    ? {
        '--drunk-amp': String(SWAY[bar.drunkLevel]),
        'filter': BLUR_PX[bar.drunkLevel]
          ? `blur(${BLUR_PX[bar.drunkLevel]}px)`
          : undefined,
      } as CSSProperties
    : undefined)
  /** Opacity of the warm vignette over the screen, 0 when sober. */
  const vignetteOpacity = computed(() => bar.drunkLevel / 3 * (reduced.value ? 0.6 : 0.4))

  return { rootClass, rootStyle, vignetteOpacity }
}
