<script lang="ts">
/** Partagé entre deux passages sur l'accueil : la question ne revient pas avant le prochain lancement. */
const askedThisLaunch = ref(false)
</script>

<script setup lang="ts">
/**
 * À l'ouverture du jeu : si la musique est coupée ou presque inaudible, propose
 * de la remettre et de la régler sur place. Une fois par lancement, et plus
 * jamais si le joueur le demande.
 */
const emit = defineEmits<{ enabled: [] }>()

/** À ce volume ou en dessous, on n'entend pour ainsi dire rien. */
const LOW_VOLUME = 0.15
const COMFORT_VOLUME = 0.5

const { t } = useI18n()
const audio = useAudioStore()
const never = useLocalStorage('shlagemon-music-prompt-off', false)

const show = ref(false)
const percent = ref(COMFORT_VOLUME * 100)
const muted = ref(false)

onMounted(() => {
  if (askedThisLaunch.value || never.value)
    return
  muted.value = !audio.isMusicEnabled
  if (!muted.value && audio.musicVolume > LOW_VOLUME)
    return
  askedThisLaunch.value = true
  percent.value = Math.round((audio.musicVolume > LOW_VOLUME
    ? audio.musicVolume
    : COMFORT_VOLUME) * 100)
  show.value = true
})

function setVolume(value: number) {
  percent.value = value
  // La musique est déjà remise : le curseur se règle à l'oreille.
  if (audio.isMusicEnabled)
    audio.musicVolume = value / 100
}

function enable() {
  audio.musicVolume = percent.value / 100
  audio.isMusicEnabled = true
  emit('enabled')
}

function accept() {
  enable()
  show.value = false
}

function decline(forever = false) {
  never.value = forever
  show.value = false
}
</script>

<template>
  <UiModal v-model="show" size="sm" :title="t('components.home.MusicPrompt.title')">
    <p class="mb-3 mt-0 text-sm">
      {{ t(`components.home.MusicPrompt.${muted ? 'muted' : 'low'}`) }}
    </p>
    <div class="flex items-center gap-3">
      <span class="i-carbon-volume-down shrink-0 text-lg text-gray-500" aria-hidden="true" />
      <UiRange
        :model-value="percent"
        :min="20"
        :max="100"
        :step="5"
        class="min-w-0 flex-1"
        :format="v => `${v} %`"
        :aria-label="t('components.home.MusicPrompt.volume')"
        @update:model-value="setVolume"
      />
      <span class="w-12 text-right text-sm font-medium tabular-nums">{{ percent }} %</span>
    </div>
    <template #footer>
      <div class="w-full flex flex-col gap-1">
        <UiButton variant="plain" size="lg" block native-type="button" data-test="music-on" @click="accept">
          <span class="i-carbon:music" aria-hidden="true" />
          {{ t('components.home.MusicPrompt.accept') }}
        </UiButton>
        <div class="flex justify-between gap-2">
          <UiButton variant="ghost" tone="neutral" size="lg" class="min-h-11 whitespace-nowrap px-2 text-sm" native-type="button" @click="decline()">
            {{ t('components.home.MusicPrompt.later') }}
          </UiButton>
          <UiButton variant="ghost" tone="neutral" size="lg" class="min-h-11 whitespace-nowrap px-2 text-sm" native-type="button" @click="decline(true)">
            {{ t('components.home.MusicPrompt.never') }}
          </UiButton>
        </div>
      </div>
    </template>
  </UiModal>
</template>
