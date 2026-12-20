<script setup lang="ts">
import { getNewsFeed } from '~/data/newsFeed'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const { t, locale } = useI18n()
const feed = computed(() => getNewsFeed(locale.value))

function formatDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(locale.value, { day: 'numeric', month: 'long', year: 'numeric' })
}
</script>

<template>
  <UiModal
    :model-value="props.modelValue"
    :title="t('components.home.NewsModal.title')"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="flex flex-col gap-4">
      <ul class="flex flex-col gap-3">
        <li v-for="entry in feed" :key="entry.key" class="flex flex-col gap-0.5 border-t border-gray-200 pt-3 first:border-0 dark:border-gray-700 first:pt-0">
          <time class="text-xs text-gray-500 dark:text-gray-400" :datetime="entry.date">{{ formatDate(entry.date) }}</time>
          <span class="font-semibold">
            <span v-if="entry.kind === 'fix'" class="mr-1 rounded bg-gray-200 px-1 text-xs font-normal dark:bg-gray-700">{{ t('components.home.NewsModal.fix') }}</span>{{ entry.title }}
          </span>
          <span v-if="entry.text" class="text-sm text-gray-600 dark:text-gray-300">{{ entry.text }}</span>
        </li>
      </ul>
    </div>
  </UiModal>
</template>
