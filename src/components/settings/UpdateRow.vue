<script setup lang="ts">
import { storeToRefs } from 'pinia'

const { t, locale } = useI18n()
const store = usePwaUpdateStore()
const { checkStatus, supported, progress } = storeToRefs(store)

const applying = ref(false)
const failed = ref(false)

const buildDate = computed(() => {
  if (typeof __BUILD_TIME__ === 'undefined')
    return ''
  const date = new Date(__BUILD_TIME__)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
})

const busy = computed(() => checkStatus.value === 'checking' || checkStatus.value === 'downloading' || applying.value)

const downloading = computed(() => checkStatus.value === 'downloading' && !applying.value)
const percent = computed(() => progress.value
  ? Math.min(100, Math.round((progress.value.done / progress.value.total) * 100))
  : null)
const progressText = computed(() => progress.value
  ? t('components.settings.UpdateRow.files', { done: progress.value.done, total: progress.value.total })
  : t('components.settings.UpdateRow.downloading'))

const status = computed(() => {
  if (failed.value)
    return t('components.settings.UpdateRow.applyFailed')
  if (applying.value)
    return t('components.settings.UpdateRow.applying')
  if (!supported.value && checkStatus.value === 'idle')
    return t('components.settings.UpdateRow.unsupported')
  switch (checkStatus.value) {
    case 'downloading': return t('components.settings.UpdateRow.downloading')
    case 'checking': return t('components.settings.UpdateRow.checking')
    case 'upToDate': return t('components.settings.UpdateRow.upToDate')
    case 'available': return t('components.settings.UpdateRow.available')
    case 'offline': return t('components.settings.UpdateRow.offline')
    case 'error': return t('components.settings.UpdateRow.error')
    default: return t('components.settings.UpdateRow.idle')
  }
})

const canCheck = computed(() => supported.value || checkStatus.value !== 'idle')

async function apply() {
  applying.value = true
  failed.value = false
  try {
    await store.reload()
  }
  catch {
    failed.value = true
    applying.value = false
  }
}
</script>

<template>
  <div class="min-h-14 flex flex-wrap items-center justify-between gap-3 px-3 py-2">
    <div class="min-w-0 flex-1" role="status" aria-live="polite">
      <p class="text-sm font-medium">
        {{ t('components.settings.UpdateRow.label') }}
      </p>
      <p
        class="text-xs"
        :class="checkStatus === 'error' || checkStatus === 'offline' || failed
          ? 'text-red-600 dark:text-red-400'
          : checkStatus === 'available'
            ? 'text-brand-700 dark:text-brand-300 font-medium'
            : 'text-gray-500 dark:text-gray-400'"
      >
        {{ status }}
      </p>
      <div
        v-if="downloading"
        class="mt-2 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
        role="progressbar"
        :aria-label="t('components.settings.UpdateRow.downloading')"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="percent ?? undefined"
        :aria-valuetext="progressText"
      >
        <div
          class="h-full rounded-full bg-brand-600 dark:bg-brand-400"
          :class="percent === null ? 'w-1/3 animate-pulse' : 'transition-[width] duration-200'"
          :style="percent === null ? undefined : { width: `${percent}%` }"
        />
      </div>
      <p v-if="downloading" class="mt-1 text-xs text-gray-500 tabular-nums dark:text-gray-400">
        {{ progressText }}<template v-if="percent !== null">
          · {{ percent }} %
        </template>
      </p>
      <p v-if="buildDate" class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
        {{ t('components.settings.UpdateRow.build', { date: buildDate }) }}
      </p>
    </div>
    <UiButton
      v-if="checkStatus === 'available' || applying || failed"
      variant="plain"
      tone="brand"
      :loading="applying"
      :disabled="applying"
      @click="apply"
    >
      {{ t(failed ? 'components.settings.UpdateRow.retry' : 'components.settings.UpdateRow.apply') }}
    </UiButton>
    <UiButton
      v-else
      variant="tonal"
      tone="neutral"
      :loading="busy"
      :disabled="busy || !canCheck"
      @click="store.checkForUpdate()"
    >
      {{ t('components.settings.UpdateRow.check') }}
    </UiButton>
  </div>
</template>
