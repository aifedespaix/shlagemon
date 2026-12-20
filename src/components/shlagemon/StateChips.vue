<script setup lang="ts">
/** États d'une carte du Shlagédex qui ont un cadre propre (voir `ListItem.vue`). */
export type CardState = 'principal' | 'new' | 'multi' | 'legend' | 'busy'

export interface StateChip {
  /** `tired` : épuisé (fatigue au maximum), sans cadre propre. */
  state: CardState | 'tired' | 'ultra'
  /** Texte lu par les lecteurs d'écran et affiché en infobulle. */
  label: string
  /** Icône UnoCSS ; absente pour la pastille textuelle « NEW ». */
  icon?: string
  /** Texte court affiché à la place de l'icône. */
  text?: string
}

/** Une pastille par état cumulé : la couleur n'est jamais le seul signal. */
defineProps<{ chips: StateChip[] }>()

const COLORS: Record<CardState | 'tired' | 'ultra', string> = {
  principal: 'bg-sky-600 dark:bg-sky-400',
  new: 'bg-emerald-600 dark:bg-emerald-400',
  multi: 'bg-pink-600 dark:bg-pink-400',
  legend: 'bg-yellow-600 dark:bg-amber-400',
  busy: 'bg-slate-500 dark:bg-slate-400',
  tired: 'bg-red-600 dark:bg-red-400',
  ultra: 'ultra-chip',
}
</script>

<template>
  <span v-if="chips.length" class="inline-flex shrink-0 items-center gap-0.5">
    <span
      v-for="chip in chips"
      :key="chip.state"
      v-tooltip="chip.label"
      class="inline-grid h-[18px] min-w-[18px] place-items-center rounded px-1 text-[10px] text-white font-extrabold leading-none tracking-wide uppercase dark:text-slate-900"
      :class="COLORS[chip.state]"
      role="img"
      :aria-label="chip.label"
    >
      <span v-if="chip.icon" :class="chip.icon" class="h-3 w-3" aria-hidden="true" />
      <template v-else>{{ chip.text }}</template>
    </span>
  </span>
</template>

<style>
/* Pastille ultra shiny : dégradé conique plat, même teinte que le cadre arc-en-ciel. */
.ultra-chip {
  background: conic-gradient(from 0deg, #ef4444, #f59e0b, #eab308, #22c55e, #06b6d4, #6366f1, #d946ef, #ef4444);
  color: #fff;
  text-shadow: 0 0 2px rgb(0 0 0 / 0.6);
}
</style>
