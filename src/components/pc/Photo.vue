<script setup lang="ts">
import type { PcDocument } from '~/data/pc/documents'
import { pcDocumentKey } from '~/data/pc/documents'

/** A "photo" found on the computer: the game's portraits pasted on a scene. */
const props = defineProps<{
  entry: PcDocument
}>()

const { t, locale } = useI18n()
const photo = computed(() => props.entry.photo!)
</script>

<template>
  <div class="min-h-0 flex flex-1 items-center justify-center bg-gray-100 p-3 dark:bg-gray-900">
    <figure class="max-h-full max-w-full w-96 flex flex-col rotate-[-1deg] bg-white p-2 pb-1 text-gray-900 shadow-xl">
      <div class="relative aspect-[4/3] w-full overflow-hidden" :style="{ background: photo.sky }" role="img" :aria-label="entry.name[locale === 'fr' ? 'fr' : 'en']">
        <div class="absolute inset-x-0 bottom-0 h-1/4" :style="{ background: photo.ground }" />
        <img
          v-for="f in photo.figures"
          :key="f.character"
          :src="`/characters/${f.character}/${f.character}.webp`"
          alt=""
          class="absolute bottom-0 w-auto object-contain"
          :style="{
            left: `${f.x}%`,
            height: `${f.size}%`,
            transform: `translateX(-50%) rotate(${f.tilt ?? 0}deg)`,
          }"
        >
        <span class="absolute bottom-1 right-2 text-xs text-orange-400 font-bold font-mono drop-shadow">{{ photo.date }}</span>
      </div>
      <figcaption class="py-2 text-center text-sm italic">
        {{ t(pcDocumentKey(entry, 'caption')) }}
      </figcaption>
    </figure>
  </div>
</template>
