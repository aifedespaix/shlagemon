<script setup lang="ts">
/**
 * Portrait of a character.
 *
 * Characters without an illustration provide an `icon`: it is drawn inside a
 * tinted medallion instead of the picture, so no missing image is requested.
 */
const props = defineProps<{
  /** Character identifier, also the folder name in `public/characters/`. */
  id: string
  /** Accessible name of the portrait. */
  alt: string
  /** UnoCSS icon class used when the character has no portrait. */
  icon?: string
  /** Variant image of the character (`<pose>.webp` in the same folder), e.g. a mood. */
  pose?: string
}>()

const src = computed(() => `/characters/${props.id}/${props.pose ?? props.id}.webp`)
</script>

<template>
  <div
    v-if="props.icon"
    role="img"
    :aria-label="props.alt"
    class="h-full w-full flex items-center justify-center"
    v-bind="$attrs"
  >
    <span
      class="aspect-square h-auto max-h-full max-w-full w-4/5 flex items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300"
    >
      <span class="h-3/5 w-3/5" :class="props.icon" aria-hidden="true" />
    </span>
  </div>
  <UiSmartPicture
    v-else
    :key="src"
    :src="src"
    :alt="props.alt"
    :widths="[512, 1024]"
    sizes="(max-width: 640px) 100vw, 256px"
    fit="contain"
    class="h-full w-full"
    v-bind="$attrs"
  />
</template>
