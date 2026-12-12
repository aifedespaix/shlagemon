import type { CSSProperties } from 'vue'

/**
 * Look of each drunk level (index = level, 0 = sober). Effects ADD UP: each
 * level keeps everything from the previous ones and turns up the dial.
 *
 * - 1: warm vignette, slow wander of the whole screen.
 * - 2: + roll, double vision (ghost shadow on text), drifting light bands.
 * - 3: + blocks of the screen drifting in opposite directions, dark bands, blur.
 * - 4: + ripple (SVG displacement, not on touch screens), colour fringes, lurches, heartbeat vignette.
 * - 5: everything much stronger, plus a third family of tearing lines.
 *
 * Blur stays at or under 1.1 px, nothing covers the screen with an opaque
 * layer and every overlay ignores the pointer, so text stays readable and
 * every control stays clickable.
 */
const LEVELS = [
  {
    amp: 0,
    blur: 0,
    ghost: 0,
    fringe: 0,
    saturate: 1,
    hue: 0,
    bands: 0,
    lurch: 0,
  },
  {
    amp: 0.35,
    blur: 0,
    ghost: 0,
    fringe: 0,
    saturate: 1.05,
    hue: 0,
    bands: 0,
    lurch: 0,
  },
  {
    amp: 0.7,
    blur: 0,
    ghost: 1,
    fringe: 0,
    saturate: 1.15,
    hue: 0,
    bands: 0.5,
    lurch: 0,
  },
  {
    amp: 1.1,
    blur: 0.4,
    ghost: 1.8,
    fringe: 0,
    saturate: 1.25,
    hue: 4,
    bands: 0.8,
    lurch: 0,
  },
  {
    amp: 1.6,
    blur: 0.7,
    ghost: 2.5,
    fringe: 1.5,
    saturate: 1.4,
    hue: 9,
    bands: 1,
    lurch: 1,
  },
  {
    amp: 2.2,
    blur: 1.1,
    ghost: 3.5,
    fringe: 2.5,
    saturate: 1.55,
    hue: 15,
    bands: 1.4,
    lurch: 1.7,
  },
] as const

/** Vignette opacity at the highest level, with and without motion. */
const VIGNETTE_MAX = 0.5
const VIGNETTE_MAX_REDUCED = 0.3

/** Level from which each family of effects starts. */
const SPLIT_FROM = 3
const RIPPLE_FROM = 4
const TEAR_FROM = 5

/**
 * Visual effect of drinking at the bar, applied to the whole game screen as a
 * filter: nothing in the interface changes, it only wobbles.
 *
 * When motion must be reduced, nothing moves or blurs: only the vignette and a
 * mild colour shift show the player's state.
 *
 * @returns Classes and style for the game root, plus the data for the overlay.
 */
export function useDrunkEffect() {
  const bar = useBarStore()
  const reduced = useReducedMotion()
  // The SVG ripple repaints the whole screen: too costly on phones, which keep
  // every other effect (bands, tearing lines, split, fringes).
  const touch = useMediaQuery('(pointer: coarse)')
  const rippling = computed(() => bar.drunkLevel >= RIPPLE_FROM && !touch.value)

  const level = computed(() => LEVELS[bar.drunkLevel] ?? LEVELS[0])
  const moving = computed(() => bar.drunkLevel > 0 && !reduced.value)

  const rootClass = computed(() => {
    if (!moving.value)
      return undefined
    const n = bar.drunkLevel
    return {
      'drunk-fx': true,
      'drunk-split': n >= SPLIT_FROM,
      'drunk-ripple': rippling.value,
    }
  })
  const rootStyle = computed<CSSProperties | undefined>(() => {
    if (bar.drunkLevel === 0)
      return undefined
    const l = level.value
    if (reduced.value)
      return { filter: `saturate(${1 + (l.saturate - 1) / 2})` }
    const filters = [`saturate(${l.saturate})`]
    if (l.hue)
      filters.push(`hue-rotate(${l.hue}deg)`)
    if (l.blur)
      filters.push(`blur(${l.blur}px)`)
    if (rippling.value)
      filters.push(`url(#drunk-ripple-${bar.drunkLevel})`)
    const shadows: string[] = []
    // Double vision: a faint copy of every text, in the text's own colour.
    if (l.ghost)
      shadows.push(`${l.ghost}px ${l.ghost / 3}px 0 color-mix(in srgb, currentColor 40%, transparent)`)
    // Colour fringes, like a misaligned eye: red to the left, cyan to the right.
    if (l.fringe) {
      shadows.push(`${-l.fringe}px 0 0 rgb(255 0 90 / 0.3)`, `${l.fringe}px 0 0 rgb(0 200 255 / 0.3)`)
    }
    return {
      '--drunk-amp': String(l.amp),
      '--drunk-lurch': String(l.lurch),
      'filter': filters.join(' '),
      'textShadow': shadows.length
        ? shadows.join(', ')
        : undefined,
    } as CSSProperties
  })

  /** Data for the overlay layers (vignette, bands, SVG filters). */
  const overlay = computed(() => ({
    level: bar.drunkLevel,
    vignetteOpacity: bar.drunkLevel / 5 * (reduced.value ? VIGNETTE_MAX_REDUCED : VIGNETTE_MAX),
    bands: moving.value ? level.value.bands : 0,
    dark: moving.value && bar.drunkLevel >= SPLIT_FROM,
    tear: moving.value && bar.drunkLevel >= TEAR_FROM,
    pulse: moving.value && bar.drunkLevel >= RIPPLE_FROM,
    ripple: moving.value && rippling.value,
  }))

  return { rootClass, rootStyle, overlay }
}
