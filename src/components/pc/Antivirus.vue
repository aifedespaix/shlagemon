<script setup lang="ts">
import { usePcSecretsStore } from '~/stores/pcSecrets'

/**
 * The antivirus of the cybercafé: a scan that reads the disk aloud (with a few
 * indiscretions on the way), then removes what it found.
 */
const { t, tm, rt } = useI18n()
const secrets = usePcSecretsStore()
const sfx = usePcSfx()
const reducedMotion = useReducedMotion()

type State = 'idle' | 'scanning' | 'done'
const state = ref<State>('idle')
const progress = ref(0)
const removed = ref(0)
/** Lines of the scan, translated: one is shown per step. */
const lines = computed(() => (tm('components.pc.Antivirus.lines') as unknown[]).map(line => rt(line as string)))
const line = computed(() => lines.value[Math.min(lines.value.length - 1, Math.floor(progress.value / 100 * lines.value.length))])

let timer: ReturnType<typeof setInterval> | undefined
function stop() {
  if (timer)
    clearInterval(timer)
  timer = undefined
}
onBeforeUnmount(stop)

function scan() {
  stop()
  state.value = 'scanning'
  progress.value = 0
  removed.value = 0
  timer = setInterval(() => {
    progress.value += 2
    if (progress.value >= 100) {
      stop()
      state.value = 'done'
      sfx.play(secrets.infected.length ? 'gWrong' : 'gWin')
    }
  }, reducedMotion.value ? 20 : 110)
}

function remove() {
  removed.value = secrets.clean()
  sfx.play('gWin')
}
</script>

<template>
  <div class="tiny-scrollbar min-h-0 flex flex-1 flex-col items-center gap-3 overflow-y-auto bg-white p-4 text-center text-gray-900 dark:bg-gray-800 dark:text-gray-100">
    <span
      class="h-16 w-16 shrink-0"
      :class="secrets.infected.length ? 'i-mdi:shield-alert text-red-600' : 'i-mdi:shield-check text-emerald-600'"
      aria-hidden="true"
    />
    <p class="text-lg font-bold" role="status">
      <template v-if="removed">
        {{ t('components.pc.Antivirus.removed', { n: removed }, removed) }}
      </template>
      <template v-else-if="state === 'done'">
        {{ secrets.infected.length ? t('components.pc.Antivirus.threats', { n: secrets.infected.length }, secrets.infected.length) : t('components.pc.Antivirus.clean') }}
      </template>
      <template v-else>
        {{ t('components.pc.Antivirus.title') }}
      </template>
    </p>

    <div v-if="state === 'scanning'" class="max-w-sm w-full flex flex-col gap-1">
      <div class="h-3 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        <div class="h-full bg-emerald-500 transition-all duration-100" :style="{ width: `${progress}%` }" />
      </div>
      <p class="min-h-10 break-all text-xs text-gray-600 font-mono dark:text-gray-300">
        {{ line }}
      </p>
    </div>

    <ul v-if="state === 'done' && secrets.infected.length" class="max-w-sm w-full flex flex-col gap-1 text-left">
      <li v-for="id in secrets.infected" :key="id" class="border border-red-300 rounded-lg bg-red-50 p-2 dark:border-red-800 dark:bg-red-950/40">
        <p class="text-sm font-bold">
          {{ t(`components.pc.Antivirus.virus.${id}.name`) }}
        </p>
        <p class="text-xs">
          {{ t(`components.pc.Antivirus.virus.${id}.text`) }}
        </p>
      </li>
    </ul>

    <UiButton v-if="state === 'done' && secrets.infected.length" tone="danger" native-type="button" @click="remove">
      <span class="i-carbon:trash-can" aria-hidden="true" />
      {{ t('components.pc.Antivirus.remove') }}
    </UiButton>
    <UiButton v-else-if="state !== 'scanning'" tone="brand" native-type="button" @click="scan">
      <span class="i-carbon:search" aria-hidden="true" />
      {{ t('components.pc.Antivirus.scan') }}
    </UiButton>
    <p class="text-[11px] text-gray-500 dark:text-gray-400">
      {{ t('components.pc.Antivirus.trial') }}
    </p>
  </div>
</template>
