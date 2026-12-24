<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { isMotionSupported, requestMotionPermission } from '~/composables/useMotionGestures'

/**
 * Fenêtres du parcours des gestes : invitation, « tu gardes ? » et accès aux
 * capteurs perdu. Une seule, montée dans App.vue. Surveille aussi que les
 * capteurs répondent encore quand les gestes sont actifs.
 */
const { t } = useI18n()
const store = useMotionOnboardingStore()
const accessibility = useAccessibilityStore()
const { pending } = storeToRefs(store)
const denied = ref(false)

const open = computed({
  get: () => pending.value !== null,
  set: (v: boolean) => {
    if (v)
      return
    // Fermer sans choisir = « pas maintenant ».
    if (pending.value === 'invite')
      store.postponeInvite()
    else if (pending.value === 'review')
      store.finishReview()
    else
      pending.value = null
  },
})

async function enable(mode: 'all' | 'capture' | 'attack') {
  denied.value = false
  const ok = await requestMotionPermission()
  if (!ok) {
    denied.value = true
    return
  }
  accessibility.motionMode = mode
  if (pending.value === 'invite')
    store.acceptInvite()
  else
    pending.value = null
}

function keep(mode: 'all' | 'capture' | 'attack' | 'off') {
  accessibility.motionMode = mode
  store.finishReview()
}

async function reallow() {
  denied.value = false
  const ok = await requestMotionPermission()
  if (ok)
    pending.value = null
  else
    denied.value = true
}

function switchOff() {
  accessibility.motionMode = 'off'
  pending.value = null
}

// Surveille la perte d'accès : aucun événement de mouvement alors que les gestes sont actifs (mobile seulement).
let lastEvent = 0
let timer: ReturnType<typeof setTimeout> | undefined
function onAnyMotion() {
  lastEvent = performance.now()
}
function armWatchdog() {
  clearTimeout(timer)
  if (!accessibility.motionControls || document.hidden || !isMotionSupported() || !window.matchMedia('(pointer: coarse)').matches)
    return
  const armedAt = performance.now()
  timer = setTimeout(() => {
    if (lastEvent < armedAt)
      store.askPermissionAgain()
  }, 4000)
}
onMounted(() => {
  if (!isMotionSupported())
    return
  window.addEventListener('devicemotion', onAnyMotion)
  document.addEventListener('visibilitychange', armWatchdog)
  watch(() => accessibility.motionMode, armWatchdog, { immediate: true })
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  if (typeof window !== 'undefined') {
    window.removeEventListener('devicemotion', onAnyMotion)
    document.removeEventListener('visibilitychange', armWatchdog)
  }
})
</script>

<template>
  <UiModal v-model="open" guard-taps :title="pending ? t(`components.settings.MotionPromptHost.${pending}.title`) : ''" size="sm">
    <div v-if="pending" class="flex flex-col gap-3">
      <p class="text-sm">
        {{ t(`components.settings.MotionPromptHost.${pending}.text`) }}
      </p>
      <p v-if="denied" class="text-xs text-red-600 dark:text-red-400">
        {{ t('components.settings.MotionSettings.denied') }}
      </p>
      <template v-if="pending === 'invite'">
        <UiButton class="min-h-11" variant="plain" @click="enable('all')">
          {{ t('components.settings.MotionPromptHost.modes.all') }}
        </UiButton>
        <UiButton class="min-h-11" variant="tonal" @click="enable('capture')">
          {{ t('components.settings.MotionPromptHost.modes.capture') }}
        </UiButton>
        <UiButton class="min-h-11" variant="tonal" @click="enable('attack')">
          {{ t('components.settings.MotionPromptHost.modes.attack') }}
        </UiButton>
        <div class="flex gap-2">
          <UiButton class="min-h-11 flex-1" variant="outline" @click="store.postponeInvite()">
            {{ t('components.settings.MotionPromptHost.later') }}
          </UiButton>
          <UiButton class="min-h-11 flex-1" variant="outline" @click="store.declineInvite()">
            {{ t('components.settings.MotionPromptHost.never') }}
          </UiButton>
        </div>
      </template>
      <template v-else-if="pending === 'review'">
        <UiButton class="min-h-11" variant="plain" @click="keep('all')">
          {{ t('components.settings.MotionPromptHost.keep.all') }}
        </UiButton>
        <UiButton class="min-h-11" variant="tonal" @click="keep('capture')">
          {{ t('components.settings.MotionPromptHost.keep.capture') }}
        </UiButton>
        <UiButton class="min-h-11" variant="tonal" @click="keep('attack')">
          {{ t('components.settings.MotionPromptHost.keep.attack') }}
        </UiButton>
        <UiButton class="min-h-11" variant="outline" @click="keep('off')">
          {{ t('components.settings.MotionPromptHost.keep.off') }}
        </UiButton>
      </template>
      <template v-else>
        <UiButton class="min-h-11" variant="plain" @click="reallow">
          {{ t('components.settings.MotionPromptHost.permission.allow') }}
        </UiButton>
        <UiButton class="min-h-11" variant="outline" @click="switchOff">
          {{ t('components.settings.MotionPromptHost.permission.off') }}
        </UiButton>
      </template>
    </div>
  </UiModal>
</template>
