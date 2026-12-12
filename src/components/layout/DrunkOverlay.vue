<script setup lang="ts">
/**
 * Layers drawn over the game while the player is drunk: warm vignette, bands
 * of light and shadow scrolling in opposite directions, tearing lines, and the
 * SVG ripple filter applied to the game root (see `useDrunkEffect`).
 *
 * Everything ignores the pointer and only animates `transform` and `opacity`,
 * so it stays cheap and never blocks a control.
 */
defineProps<{
  level: number
  vignetteOpacity: number
  /** Strength of the light bands, 0 = none. */
  bands: number
  dark: boolean
  tear: boolean
  pulse: boolean
  ripple: boolean
}>()
</script>

<template>
  <div v-if="level > 0" class="drunk-layer pointer-events-none absolute inset-0 z-50 overflow-hidden" aria-hidden="true">
    <div class="drunk-vignette" :class="{ 'drunk-vignette-pulse': pulse }" :style="{ opacity: vignetteOpacity }" />
    <div v-if="bands" class="drunk-bands drunk-bands-light" :style="{ opacity: bands }" />
    <div v-if="dark" class="drunk-bands drunk-bands-dark" :style="{ opacity: bands }" />
    <div v-if="tear" class="drunk-bands drunk-bands-tear" />
  </div>
  <svg v-if="ripple" class="drunk-layer absolute size-0" aria-hidden="true" focusable="false">
    <!-- Static wavy displacement: the whole screen is warped, text stays legible. -->
    <filter id="drunk-ripple-4" x="-2%" y="-2%" width="104%" height="104%">
      <feTurbulence type="fractalNoise" baseFrequency="0.004 0.012" numOctaves="1" seed="3" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="7" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    <filter id="drunk-ripple-5" x="-3%" y="-3%" width="106%" height="106%">
      <feTurbulence type="fractalNoise" baseFrequency="0.004 0.014" numOctaves="2" seed="7" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="14" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </svg>
</template>
