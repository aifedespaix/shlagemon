<script setup lang="ts">
import type { Character } from '~/type/character'

/**
 * Réplique d'un personnage : pastille ronde + bulle. Sert d'en-tête aux écrans
 * de village (élevage, dojo…) pour donner la voix du lieu sans dialogue modal.
 */
defineProps<{
  character: Character
  text: string
}>()
</script>

<template>
  <div class="flex items-start gap-2">
    <div class="h-12 w-12 shrink-0 overflow-hidden border-2 border-gray-200 rounded-full bg-gray-100 dark:border-gray-700 dark:bg-gray-800">
      <CharacterImage
        :id="character.id"
        :alt="character.name"
        :icon="character.icon"
        class="object-cover object-top"
      />
    </div>
    <p
      class="relative min-h-10 flex-1 rounded-2xl rounded-tl-none bg-gray-100 px-3 py-2 text-sm dark:bg-gray-800"
      role="status"
      aria-live="polite"
    >
      <span class="sr-only">{{ character.name }} :</span>
      {{ text }}
    </p>
  </div>
</template>
