<script setup lang="ts">
import type { Character } from '~/type/character'

/**
 * Card of a patron sitting at a village bar: portrait, name, one-liner and
 * a badge telling whether the talk is new or useful right now.
 */
const props = defineProps<{
  /** Patron to talk to. */
  character: Character
  /** One-liner shown under the name, already translated. */
  teaser: string
  /** The talk helps the player right now. */
  relevant: boolean
  /** The player has not finished this talk yet. */
  unheard: boolean
}>()
const emit = defineEmits<{
  /** The player wants to talk to this patron. */
  (e: 'talk'): void
}>()
const { t } = useI18n()

const status = computed<'tip' | 'new' | 'heard'>(() => {
  if (!props.unheard)
    return 'heard'
  return props.relevant ? 'tip' : 'new'
})
</script>

<template>
  <button
    type="button"
    class="group relative w-full flex items-center gap-3 border rounded-2xl bg-white p-2 text-left shadow-sm transition active:scale-[0.98] dark:bg-gray-800 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 motion-reduce:transition-none motion-reduce:active:scale-100"
    :class="status === 'tip'
      ? 'border-amber-400 dark:border-amber-500'
      : 'border-gray-200 dark:border-gray-700 hover:border-sky-400'"
    @click="emit('talk')"
  >
    <span class="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-900">
      <CharacterImage :id="props.character.id" :alt="props.character.name" :icon="props.character.icon" />
    </span>
    <span class="min-w-0 flex flex-1 flex-col gap-0.5">
      <span class="flex items-center gap-2">
        <span class="truncate text-base font-bold leading-tight">{{ props.character.name }}</span>
        <span
          v-if="status === 'tip'"
          class="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800 font-semibold dark:bg-amber-900/60 dark:text-amber-200"
        >
          <span class="i-carbon:idea h-3.5 w-3.5" aria-hidden="true" />
          {{ t('components.bar.PatronCard.tip') }}
        </span>
        <span
          v-else-if="status === 'new'"
          class="inline-flex shrink-0 items-center rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-800 font-semibold dark:bg-sky-900/60 dark:text-sky-200"
        >
          {{ t('components.bar.PatronCard.new') }}
        </span>
        <span v-else class="sr-only">{{ t('components.bar.PatronCard.heard') }}</span>
      </span>
      <span class="text-sm text-gray-600 leading-snug italic dark:text-gray-300">{{ props.teaser }}</span>
    </span>
    <span
      class="h-5 w-5 shrink-0 transition group-hover:translate-x-0.5 motion-reduce:transition-none"
      :class="status === 'heard' ? 'i-carbon:checkmark text-gray-400' : 'i-carbon:chat text-gray-400'"
      aria-hidden="true"
    />
  </button>
</template>
