<script setup lang="ts">
import type { Locale } from '~/constants/locales'
import { defaultLocale } from '~/constants/locales'
import { news } from '~/data/news'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const { t, locale } = useI18n()
const lang = computed(() => (locale.value in news[0].title
  ? locale.value
  : defaultLocale) as Locale)

function formatDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(lang.value, { day: 'numeric', month: 'long', year: 'numeric' })
}
</script>

<template>
  <UiModal
    :model-value="props.modelValue"
    footer-close
    :aria-label="t('components.home.NewsModal.title')"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="max-h-[70dvh] flex flex-col gap-4 overflow-auto p-1">
      <h2 class="text-lg font-bold">
        {{ t('components.home.NewsModal.title') }}
      </h2>
      <ul class="flex flex-col gap-3">
        <li v-for="entry in news" :key="entry.date + entry.title.fr" class="flex flex-col gap-0.5 border-t border-gray-200 pt-3 first:border-0 dark:border-gray-700 first:pt-0">
          <time class="text-xs text-gray-500 dark:text-gray-400" :datetime="entry.date">{{ formatDate(entry.date) }}</time>
          <span class="font-semibold">{{ entry.title[lang] }}</span>
          <span class="text-sm text-gray-600 dark:text-gray-300">{{ entry.text[lang] }}</span>
        </li>
      </ul>
    </div>
  </UiModal>
</template>
