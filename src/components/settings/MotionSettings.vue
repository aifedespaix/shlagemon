<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { isMotionSupported, requestMotionPermission, useMotionGestures } from '~/composables/useMotionGestures'
import SettingsGroup from './SettingsGroup.vue'
import SettingsSegmented from './SettingsSegmented.vue'

/**
 * Commandes au mouvement du téléphone : lancer = ball, secousse = attaque.
 * La permission iOS est demandée au clic sur l'interrupteur (geste utilisateur).
 * Une zone de test montre l'intensité et le dernier geste reconnu, pour régler la sensibilité.
 */
const { t } = useI18n()
const accessibility = useAccessibilityStore()
const { motionMode, motionControls, motionSensitivity } = storeToRefs(accessibility)
const MODES = ['off', 'all', 'capture', 'attack'] as const
const modeOptions = computed(() => MODES.map(m => ({
  value: m as string,
  label: t(`components.settings.MotionSettings.modes.${m}`),
})))
const supported = ref(false)
const denied = ref(false)
const intensity = ref(0)
const hits = ref(0)
const lastGesture = ref<'throw' | 'hit' | null>(null)

onMounted(() => {
  supported.value = isMotionSupported()
})

function setMode(value: string) {
  const mode = value as typeof MODES[number]
  if (mode === 'off') {
    motionMode.value = 'off'
    return
  }
  denied.value = false
  // Appelé directement dans le clic : iOS exige un geste de l'utilisateur.
  requestMotionPermission().then((ok) => {
    if (ok)
      motionMode.value = mode
    denied.value = !ok
  })
}

// Zone de test : la modale est ouverte, donc `onGesture` reste muet ; on lit tout via `onAnyGesture`.
useMotionGestures({
  enabled: () => motionControls.value,
  sensitivity: () => motionSensitivity.value,
  onIntensity: (m) => {
    intensity.value = Math.max(m, intensity.value * 0.9)
  },
  onGesture: () => {},
  onAnyGesture: (g) => {
    lastGesture.value = g
    if (g === 'hit')
      hits.value++
  },
})
</script>

<template>
  <SettingsGroup :title="t('components.settings.MotionSettings.title')">
    <div class="flex flex-col gap-2 px-3 py-2" :class="{ 'pointer-events-none opacity-50': !supported }">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        {{ supported ? t('components.settings.MotionSettings.description') : t('components.settings.MotionSettings.unsupported') }}
      </p>
      <SettingsSegmented
        :model-value="motionMode"
        :options="modeOptions"
        :label="t('components.settings.MotionSettings.label')"
        @update:model-value="setMode"
      />
    </div>
    <p v-if="denied" class="px-3 text-xs text-red-600 dark:text-red-400">
      {{ t('components.settings.MotionSettings.denied') }}
    </p>
    <template v-if="motionControls">
      <div class="flex flex-col gap-1 px-3 py-2">
        <label class="text-sm font-semibold" for="motion-sensitivity">
          {{ t('components.settings.MotionSettings.sensitivity') }}
          <span class="text-gray-500 font-normal">{{ motionSensitivity }}/5</span>
        </label>
        <input
          id="motion-sensitivity"
          v-model.number="motionSensitivity"
          type="range"
          min="1"
          max="5"
          step="1"
          class="min-h-11 w-full"
        >
        <p class="text-xs text-gray-500 dark:text-gray-400">
          {{ t('components.settings.MotionSettings.sensitivityHint') }}
        </p>
      </div>
      <div class="flex flex-col gap-2 px-3 py-2">
        <div class="text-sm font-semibold">
          {{ t('components.settings.MotionSettings.test') }}
        </div>
        <div class="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
          <div class="h-full bg-brand transition-[width] duration-75" :style="{ width: `${Math.min(100, intensity * 3)}%` }" />
        </div>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          {{ lastGesture ? t(`components.settings.MotionSettings.last.${lastGesture}`, { n: hits }) : t('components.settings.MotionSettings.none') }}
        </p>
      </div>
    </template>
  </SettingsGroup>
</template>
