<script setup lang="ts">
import { multiExp as multiExpItem, odorElixir } from '~/data/items'

/** États d'une carte du Shlagédex qui ont un cadre propre (voir `ListItem.vue`). */
export type CardState = 'principal' | 'new' | 'multi' | 'legend' | 'busy'

/** Tous les états qui ont un emplacement de pastille. */
export type ChipState = Exclude<CardState, 'busy'> | 'fav' | 'tired' | 'odor'

export interface StateChip {
  /** `tired` : épuisé (fatigue au maximum), sans cadre propre. */
  state: ChipState
  /** Texte lu par les lecteurs d'écran et affiché en infobulle. */
  label: string
  /** Icône UnoCSS de la pastille ; celle de l'emplacement par défaut. */
  icon?: string
}

const props = withDefaults(defineProps<{
  /** Pastilles actives, dans n'importe quel ordre. */
  chips: StateChip[]
  /** Pastille plus petite (tuiles de la grille). */
  compact?: boolean
}>(), { compact: false })

/**
 * Ordre des emplacements, identique sur toutes les cartes : un état garde toujours
 * la même place, que les autres soient actifs ou non. Les emplacements inactifs
 * restent visibles, en fantôme, pour que les lignes s'alignent, et disent au survol
 * à quoi ils servent.
 * L'étoile à cinq branches est réservée aux favoris (le shiny est l'éclat à quatre branches).
 */
const CHIP_SLOTS: { state: ChipState, icon: string }[] = [
  { state: 'principal', icon: 'i-carbon-checkmark' },
  { state: 'new', icon: 'i-mdi:exclamation-thick' },
  { state: 'multi', icon: multiExpItem.icon },
  { state: 'legend', icon: 'i-mdi:crown' },
  { state: 'fav', icon: 'i-carbon:star-filled' },
  { state: 'tired', icon: 'i-mdi:sleep-off' },
  { state: 'odor', icon: odorElixir.icon },
]

const COLORS: Record<ChipState, string> = {
  principal: 'bg-sky-600 dark:bg-sky-400',
  new: 'bg-emerald-600 dark:bg-emerald-400',
  multi: 'bg-pink-600 dark:bg-pink-400',
  legend: 'bg-yellow-600 dark:bg-amber-400',
  fav: 'bg-amber-500 dark:bg-amber-400',
  tired: 'bg-red-600 dark:bg-red-400',
  odor: 'bg-violet-600 dark:bg-violet-400',
}

const { t } = useI18n()

const slots = computed(() => CHIP_SLOTS.map(slot => ({
  ...slot,
  chip: props.chips.find(c => c.state === slot.state),
})))
</script>

<template>
  <span
    class="state-chips inline-flex shrink-0 items-center"
    :class="compact ? 'w-full justify-between' : 'gap-0.5'"
    @contextmenu.stop.prevent
  >
    <span
      v-for="slot in slots"
      :key="slot.state"
      v-tooltip="slot.chip?.label ?? t(`components.shlagemon.ListItem.off.${slot.state}`)"
      class="inline-grid place-items-center rounded"
      :class="[
        compact ? 'h-[15px] w-[15px]' : 'h-[18px] w-[18px]',
        slot.chip
          ? `${COLORS[slot.state]} text-white dark:text-slate-900`
          : 'bg-gray-300/40 text-gray-400/60 dark:bg-white/10 dark:text-white/20',
      ]"
      :role="slot.chip ? 'img' : undefined"
      :aria-label="slot.chip?.label"
      :aria-hidden="slot.chip ? undefined : true"
    >
      <span :class="[slot.chip?.icon ?? slot.icon, compact ? 'h-2.5 w-2.5' : 'h-3 w-3']" aria-hidden="true" />
    </span>
  </span>
</template>
