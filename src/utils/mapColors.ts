/** Fallback when the CSS tokens are not readable (SSR, tests): the default violet. */
const FALLBACK_BRAND = 'rgb(132 88 221)'

/**
 * Main color as a CSS color Leaflet can use (it cannot read `var()`), taken from
 * the `--brand-solid` token so the map follows the palette picked in the settings.
 */
export function brandColor(): string {
  if (typeof document === 'undefined')
    return FALLBACK_BRAND
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--brand-solid').trim()
  return raw
    ? `rgb(${raw})`
    : FALLBACK_BRAND
}
