<script setup lang="ts">
import type { Character } from '~/type/character'

/**
 * Round profile picture of a character: the portrait zoomed on the face, or
 * the character's icon when no portrait is drawn yet.
 */
const props = withDefaults(defineProps<{
  /** Character shown. */
  character: Character
  /** Online dot in the corner. */
  online?: boolean
}>(), {
  online: false,
})

const base = computed(() => `/characters/${props.character.id}/${props.character.id}-w512`)
</script>

<template>
  <span class="relative inline-flex shrink-0" aria-hidden="true">
    <span class="h-full w-full overflow-hidden border-2 border-white rounded-full bg-amber-100 shadow-sm dark:border-gray-700 dark:bg-amber-900/50">
      <span
        v-if="props.character.icon"
        class="h-full w-full flex items-center justify-center text-amber-700 dark:text-amber-300"
      >
        <span class="h-3/5 w-3/5" :class="props.character.icon" />
      </span>
      <picture v-else class="block h-full w-full">
        <source :srcset="`${base}.avif`" type="image/avif">
        <img
          :src="`${base}.webp`"
          alt=""
          loading="lazy"
          decoding="async"
          class="pc-avatar-img h-full w-full object-cover"
        >
      </picture>
    </span>
    <span
      v-if="props.online"
      class="absolute bottom-0 right-0 h-1/4 w-1/4 border-2 border-white rounded-full bg-green-500 dark:border-gray-800"
    />
  </span>
</template>

<style scoped>
.pc-avatar-img {
  object-position: 50% 0%;
  transform: scale(1.9);
  transform-origin: 50% 6%;
}
</style>
