import type { CSSProperties } from 'vue'

/**
 * Look of each drunk level (index = level, 0 = sober). Every level adds to
 * the previous one: warm vignette and sway first, then colour shift, double
 * vision, blur and a stronger roll. Blur stays under 1.2 px and nothing
 * covers the screen, so text stays readable and every control stays clickable.
 */
const LEVELS = [
  {
    sway: 0,
    blur: 0,
    ghost: 0,
    saturate: 1,
    hue: 0,
  },
  {
    sway: 0.3,
    blur: 0,
    ghost: 0,
    saturate: 1.05,
    hue: 0,
  },
  {
    sway: 0.6,
    blur: 0,
    ghost: 0.8,
    saturate: 1.15,
    hue: 0,
  },
  {
    sway: 1,
    blur: 0.4,
    ghost: 1.5,
    saturate: 1.25,
    hue: 4,
  },
  {
    sway: 1.5,
    blur: 0.7,
    ghost: 2.5,
    saturate: 1.4,
    hue: 9,
  },
  {
    sway: 2,
    blur: 1.1,
    ghost: 3.5,
    saturate: 1.55,
    hue: 15,
  },
] as const

/** Vignette opacity at the highest level, with and without motion. */
const VIGNETTE_MAX = 0.45
const VIGNETTE_MAX_REDUCED = 0.3

/**
 * Visual effect of drinking at the bar, applied to the whole game screen.
 *
 * Each level adds: warm vignette, sway, colour shift, double vision (ghost
 * shadow on every text), blur. When motion must be reduced, nothing moves or
 * blurs: only the vignette and a mild colour shift show the player's state.
 *
 * @returns Class and style for the game root, and the vignette opacity.
 */
export function useDrunkEffect() {
  const bar = useBarStore()
  const reduced = useReducedMotion()

  const level = computed(() => LEVELS[bar.drunkLevel] ?? LEVELS[0])
  const swaying = computed(() => bar.drunkLevel > 0 && !reduced.value)

  const rootClass = computed(() => swaying.value ? 'drunk-sway' : undefined)
  const rootStyle = computed<CSSProperties | undefined>(() => {
    if (bar.drunkLevel === 0)
      return undefined
    const l = level.value
    if (reduced.value) {
      return { filter: `saturate(${1 + (l.saturate - 1) / 2})` }
    }
    const filters = [`saturate(${l.saturate})`]
    if (l.hue)
      filters.push(`hue-rotate(${l.hue}deg)`)
    if (l.blur)
      filters.push(`blur(${l.blur}px)`)
    return {
      '--drunk-amp': String(l.sway),
      'filter': filters.join(' '),
      // Double vision: a faint copy of every text, in the text's own colour.
      'textShadow': l.ghost
        ? `${l.ghost}px ${l.ghost / 3}px 0 color-mix(in srgb, currentColor 40%, transparent)`
        : undefined,
    } as CSSProperties
  })
  /** Opacity of the warm vignette over the screen, 0 when sober. */
  const vignetteOpacity = computed(() =>
    bar.drunkLevel / 5 * (reduced.value ? VIGNETTE_MAX_REDUCED : VIGNETTE_MAX))

  return { rootClass, rootStyle, vignetteOpacity }
}
