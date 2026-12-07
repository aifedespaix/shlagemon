<script setup lang="ts">
/**
 * Pastille de valeur de la barre de titre.
 * - Sans `action` : simple information, un tap/clic affiche la valeur exacte (bulle).
 * - Avec `action` : vrai bouton (bordure, chevron, retour au toucher) ; un survol
 *   desktop affiche toujours la bulle, un tap déclenche l'action.
 * La zone tactile fait 44 px de haut sans agrandir la barre (pseudo-élément).
 */
const props = withDefaults(defineProps<{
  /** Texte de la bulle (valeur exacte, détail). */
  tooltip: string
  /** Libellé accessible complet. */
  label?: string
  /** Rend la pastille cliquable comme un bouton. */
  action?: boolean
}>(), { label: undefined, action: false })

const emit = defineEmits<{ (e: 'click', event: MouseEvent): void }>()

const ui = useUIStore()

const tooltipOptions = computed(() => {
  // Écran tactile : un tap ouvre la bulle (information) ; une action garde son tap pour elle.
  if (ui.isMobile && !props.action) {
    return {
      content: props.tooltip,
      triggers: ['click'],
      hideTriggers: (events: string[]) => [...events, 'click'],
      autoHide: true,
      delay: { show: 0, hide: 0 },
    }
  }
  if (ui.isMobile)
    return { content: props.tooltip, triggers: [] }
  return props.tooltip
})

function onClick(event: MouseEvent) {
  if (props.action)
    emit('click', event)
}
</script>

<template>
  <button
    v-tooltip.bottom="tooltipOptions"
    type="button"
    :aria-label="label ?? tooltip"
    class="relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums outline-none transition duration-150 ease-out before:absolute sm:gap-1.5 sm:px-2 sm:py-1 sm:text-xs focus-visible:ring-2 focus-visible:ring-brand-500 before:content-[''] before:-inset-x-0.5 before:-inset-y-2.5"
    :class="action
      ? 'cursor-pointer bg-brand-500/10 text-brand-700 ring-1 ring-inset ring-brand-500/40 hover:bg-brand-500/20 active:scale-95 active:bg-brand-500/30 dark:bg-brand-400/10 dark:text-brand-200 dark:ring-brand-400/40'
      : 'cursor-default bg-black/5 text-gray-800 active:scale-95 active:bg-black/10 dark:bg-white/10 dark:text-gray-100 dark:active:bg-white/20'"
    @click="onClick"
  >
    <slot />
    <span v-if="action" class="i-carbon-chevron-down text-[10px] opacity-70 -ml-0.5" aria-hidden="true" />
  </button>
</template>
