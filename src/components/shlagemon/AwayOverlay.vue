<script setup lang="ts">
/** Nature de l'absence : activité (dojo, labo, élevage), repos à l'auberge ou épuisement. */
export type AwayKind = 'activity' | 'rest' | 'exhausted'

const props = defineProps<{
  kind: AwayKind
  icon: string
  title: string
  sub: string
  /** Avancement de 0 à 1. */
  progress: number
  /** Raccourci de voyage vers le village où récupérer le Shlagémon (bouton rond à gauche en liste, les actions Favori/Terminé restant à droite). */
  travelLabel?: string
  /** En grille, la carte est étroite : le bouton de voyage passe en bas à droite. */
  grid?: boolean
}>()
const emit = defineEmits<{ travel: [] }>()

const COLORS: Record<AwayKind, { fill: string, plate: string }> = {
  activity: {
    fill: 'bg-sky-600 dark:bg-sky-400',
    plate: 'border-sky-600 text-sky-700 dark:border-sky-400 dark:text-sky-300',
  },
  rest: {
    fill: 'bg-pink-600 dark:bg-pink-400',
    plate: 'border-pink-600 text-pink-700 dark:border-pink-400 dark:text-pink-300',
  },
  exhausted: {
    fill: 'bg-red-600 dark:bg-red-400',
    plate: 'border-red-600 text-red-700 dark:border-red-400 dark:text-red-300',
  },
}
const colors = computed(() => COLORS[props.kind])
const percent = computed(() => Math.round(Math.min(1, Math.max(0, props.progress)) * 100))
</script>

<template>
  <!--
    Voile sur toute la carte : le contenu passe en gris et s'estompe, la progression
    remplit le fond comme une barre de lecture, le message est posé au centre.
  -->
  <div
    class="away-layer pointer-events-none absolute inset-0 z-[1]"
    role="progressbar"
    :aria-label="`${title}. ${sub}`"
    :aria-valuemin="0"
    :aria-valuemax="100"
    :aria-valuenow="percent"
  >
    <div class="away-veil absolute inset-0 overflow-hidden rounded-[0.4rem] bg-white/80 dark:bg-gray-900/80">
      <div
        class="absolute inset-y-0 left-0 opacity-30"
        :class="colors.fill"
        :style="{ width: `${percent}%` }"
      />
    </div>
    <div :class="travelLabel && !grid ? '!pl-12' : ''" class="absolute inset-0 flex items-center justify-center p-1.5">
      <div
        class="max-w-[94%] border-[1.5px] rounded-lg bg-white px-3 py-1 text-center leading-tight dark:bg-gray-900"
        :class="colors.plate"
      >
        <b class="block text-sm font-extrabold">
          <span :class="icon" class="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden="true" />{{ title }}
        </b>
        <span class="block text-xs text-gray-800 font-semibold dark:text-gray-100">{{ sub }}</span>
      </div>
    </div>
    <!-- Pas de <button> imbriqué dans la carte : un span à rôle bouton, clavier compris. -->
    <span
      v-if="travelLabel"
      v-tooltip="travelLabel"
      role="button"
      tabindex="0"
      class="away-travel pointer-events-auto absolute flex cursor-pointer items-center justify-center border-2 rounded-full bg-white shadow dark:bg-gray-900"
      :class="[colors.plate, grid ? 'bottom-1.5 right-1.5 size-8' : 'left-1.5 top-1/2 size-9 -translate-y-1/2']"
      :aria-label="travelLabel"
      data-testid="away-travel"
      @click.stop="emit('travel')"
      @keydown.enter.space.stop.prevent="emit('travel')"
    >
      <span class="i-mdi:map-marker-right h-5 w-5" aria-hidden="true" />
    </span>
  </div>
</template>

<style>
.away-veil {
  -webkit-backdrop-filter: grayscale(1);
  backdrop-filter: grayscale(1);
}
</style>
