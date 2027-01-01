<script setup lang="ts">
import { HAPTIC, vibrate } from '~/utils/haptics'

interface Props {
  title: string
  /** Libellé accessible du bouton de sortie (ex. « Quitter le village »). Vide = pas de bouton. */
  exitText?: string
  /**
   * Lieu d'un village : le bouton « Village » remplace « Quitter » et la croix,
   * et la sortie passe par les gardes de partie en cours.
   */
  village?: boolean
  limitSize?: boolean
  /**
   * Whether to display the footer section (slot `footer`).
   *
   * Defaults to `true`.
   */
  showFooter?: boolean
  /**
   * Affiche la croix de fermeture tout à droite de l'en-tête (et Quitter en pied sur mobile).
   *
   * Defaults to `true`.
   */
  showExit?: boolean
  /** Le panneau reste ouvert à la sortie (un lieu rend la place à un autre) : il ne glisse pas. */
  steady?: boolean
  /** Libellé visible du bouton de sortie (défaut « Quitter »). */
  exitLabel?: string
  /** Icône du bouton de retour de l'en-tête PC. */
  exitIcon?: string
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<Props>(), {
  exitText: '',
  limitSize: false,
  village: false,
  showFooter: true,
  showExit: true,
})
const emit = defineEmits<{ (e: 'exit'): void }>()
const slots = useSlots()
const { t } = useI18n()

const isMobile = useMediaQuery('(max-width: 767px)')
const hasExit = computed(() => props.showExit && (props.village || !!props.exitText))
/** Sur mobile, Quitter est aussi en pied de panneau, à portée du pouce. */
const exitInFooter = computed(() => hasExit.value && isMobile.value)
/** Sur PC, bouton « Quitter » libellé en haut à gauche (retour), à la place de la croix. */
const exitInHeader = computed(() => hasExit.value && !isMobile.value)
const hasHeader = computed(() => hasExit.value || !!props.title || !!slots.title)
const leaving = ref(false)
/** Suit `village` : le Village F garde le même panneau de la place du village à ses lieux. */
const villageExit = shallowRef<ReturnType<typeof useVillageExitStore> | null>(null)
const quit = () => emit('exit')
function forgetExit() {
  if (villageExit.value?.exit === quit)
    villageExit.value.exit = null
  villageExit.value = null
}
watch(() => props.village, (village) => {
  forgetExit()
  if (village) {
    villageExit.value = useVillageExitStore()
    villageExit.value.exit = quit
  }
}, { immediate: true })
onBeforeUnmount(forgetExit)
const confirmOpen = computed({
  get: () => !!villageExit.value?.pending,
  set: (open) => {
    if (!open)
      villageExit.value?.cancel()
  },
})

function prefersReducedMotion() {
  if (typeof document === 'undefined')
    return true
  const html = document.documentElement.classList
  if (html.contains('reduce-motion'))
    return true
  return !html.contains('reduce-motion-off') && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function onExit() {
  if (villageExit.value)
    villageExit.value.request(leave)
  else
    leave()
}

function leave() {
  if (!isMobile.value) {
    emit('exit')
    return
  }
  vibrate(HAPTIC.tick)
  if (props.steady || prefersReducedMotion()) {
    emit('exit')
    return
  }
  // Sortie douce : le panneau glisse vers le bas avant de se fermer.
  leaving.value = true
  setTimeout(() => {
    leaving.value = false
    emit('exit')
  }, 160)
}
const hasFooter = computed(() => props.showFooter && !!slots.footer)
</script>

<template>
  <section class="titled-panel h-full w-full flex flex-col gap-0.5 overflow-hidden" :class="[showFooter ? 'p-1' : 'p-0', limitSize ? 'max-w-xl' : '', leaving ? 'titled-panel--leaving' : '']" v-bind="$attrs">
    <header v-if="hasHeader" class="grid min-h-8 shrink-0 items-center gap-1" :class="[showFooter ? '' : 'px-1 pt-0.5', exitInHeader ? 'grid-cols-[1fr_auto_1fr]' : 'grid-cols-[2.75rem_1fr_2.75rem]']">
      <LayoutVillageExit v-if="exitInHeader && props.village" class="justify-self-start" @click="onExit" />
      <UiButton
        v-else-if="exitInHeader"
        variant="ghost"
        tone="neutral"
        size="sm"
        native-type="button"
        class="justify-self-start"
        :aria-label="props.exitText"
        @click="onExit"
      >
        <div :class="props.exitIcon ?? 'i-carbon:arrow-left'" aria-hidden="true" />
        <span class="max-w-48 truncate">{{ props.exitLabel ?? t('components.layout.TitledPanel.exit') }}</span>
      </UiButton>
      <span v-else />
      <div v-if="slots.title" class="min-w-0 text-sm">
        <slot name="title" />
      </div>
      <h2 v-else-if="props.title" class="min-w-0 truncate text-center text-sm font-bold leading-none">
        {{ props.title }}
      </h2>
      <span v-else />
      <UiCloseButton
        v-if="hasExit && !exitInHeader && !props.village"
        class="justify-self-end"
        :label="props.exitText"
        @click="onExit"
      />
      <span v-else />
    </header>
    <div class="flex flex-1 flex-col gap-2 overflow-hidden">
      <slot />
    </div>
    <div v-if="hasFooter" class="flex flex-wrap justify-end gap-1 bg-white dark:bg-gray-900">
      <slot name="footer" />
    </div>
    <div
      v-if="props.village && (exitInFooter || slots.actions)"
      class="flex shrink-0 items-stretch gap-2 pb-[max(0.25rem,env(safe-area-inset-bottom))]"
      :class="showFooter ? '' : 'px-1'"
    >
      <LayoutVillageExit v-if="exitInFooter" large @click="onExit" />
      <slot name="actions" />
    </div>
    <div v-else-if="exitInFooter" class="titled-panel__exit shrink-0 pb-[max(0.25rem,env(safe-area-inset-bottom))]" :class="showFooter ? '' : 'px-1'">
      <UiButton
        variant="tonal"
        tone="neutral"
        size="lg"
        block
        native-type="button"
        class="min-h-12"
        :aria-label="props.exitText"
        @click="onExit"
      >
        <div class="i-carbon:logout" aria-hidden="true" />
        {{ props.exitLabel ?? t('components.layout.TitledPanel.exit') }}
      </UiButton>
    </div>
  </section>
  <UiModal v-if="villageExit" v-model="confirmOpen" size="sm" :title="villageExit.pending?.guard.title ?? ''">
    <div v-if="villageExit.pending" class="flex flex-col gap-3">
      <p class="text-sm">
        {{ villageExit.pending.guard.text }}
      </p>
      <div class="flex justify-end gap-2">
        <UiButton variant="outline" tone="neutral" native-type="button" @click="villageExit.cancel()">
          {{ villageExit.pending.guard.stayLabel }}
        </UiButton>
        <UiButton variant="plain" tone="danger" native-type="button" data-test="village-exit-confirm" @click="villageExit.confirm()">
          {{ villageExit.pending.guard.confirmLabel }}
        </UiButton>
      </div>
    </div>
  </UiModal>
</template>

<style scoped>
.titled-panel {
  transition:
    transform 160ms ease-in,
    opacity 160ms ease-in;
}
.titled-panel--leaving {
  transform: translateY(0.75rem);
  opacity: 0;
}
</style>
