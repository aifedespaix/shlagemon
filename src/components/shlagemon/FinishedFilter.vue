<script setup lang="ts">
import type { DexStatus } from '~/stores/dexFilter'

/**
 * Dossiers du Shlagédex, comme une boîte mail : En cours (défaut), Terminés
 * (la boîte d'archives) ou Tout, qui s'excluent. L'étoile, à part, ne garde que
 * les favoris (en cours comme terminés). Le « ⋯ » ouvre la gestion.
 */
const props = withDefaults(defineProps<{
  /** Statut contrôlé par le parent (modales) ; sinon celui du Shlagédex. */
  modelValue?: DexStatus
  /** Étoile contrôlée par le parent (modales) ; sinon celle du Shlagédex. */
  favOnly?: boolean
  /** Affiche le « ⋯ » de gestion (réservé au panneau Shlagédex). */
  manage?: boolean
}>(), { modelValue: undefined, favOnly: undefined, manage: true })
const emit = defineEmits<{ 'update:modelValue': [value: DexStatus], 'update:favOnly': [value: boolean] }>()
const { t } = useI18n()
const filter = useDexFilterStore()
const current = computed(() => props.modelValue ?? filter.status)
const starred = computed(() => props.favOnly ?? filter.favOnly)
function setStatus(v: DexStatus) {
  if (props.modelValue !== undefined)
    emit('update:modelValue', v)
  else
    filter.status = v
}
/** Dossier quitté en allumant l'étoile, à retrouver en l'éteignant. */
let before: DexStatus | null = null
function pick(v: DexStatus) {
  before = null
  setStatus(v)
}
/** Allumer l'étoile montre tous les favoris ; les dossiers peuvent ensuite affiner. */
function toggleStar() {
  const next = !starred.value
  if (next) {
    before = current.value
    setStatus('all')
  }
  else if (before) {
    setStatus(before)
    before = null
  }
  if (props.favOnly !== undefined)
    emit('update:favOnly', next)
  else
    filter.favOnly = next
}
const dex = useShlagedexStore()
const finished = useDexFinishedStore()

/** Les compteurs des dossiers suivent l'étoile. */
const scope = computed(() => starred.value ? finished.favorites : dex.shlagemons)
const doneCount = computed(() => scope.value.filter(m => m.finished).length)
const options = computed(() => [
  {
    value: 'open' as const,
    icon: 'i-carbon:in-progress',
    label: t('components.shlagemon.FinishedFilter.open'),
    count: scope.value.length - doneCount.value,
  },
  {
    value: 'done' as const,
    icon: 'i-carbon:checkmark-filled',
    label: t('components.shlagemon.FinishedFilter.done'),
    count: doneCount.value,
  },
  {
    value: 'all' as const,
    icon: 'i-carbon:grid',
    label: t('components.shlagemon.FinishedFilter.all'),
    count: scope.value.length,
  },
])
</script>

<template>
  <div class="flex items-center gap-1.5 pb-1">
    <div
      class="finished-filter h-9 min-w-0 flex flex-1 overflow-hidden border border-gray-300 rounded-lg bg-white dark:border-gray-700 dark:bg-gray-900"
      role="radiogroup"
      :aria-label="t('components.shlagemon.FinishedFilter.label')"
    >
      <button
        v-for="o in options"
        :key="o.value"
        v-tooltip.bottom="`${o.label} · ${o.count}`"
        type="button"
        role="radio"
        :aria-checked="current === o.value"
        :aria-label="`${o.label} ${o.count}`"
        class="relative min-w-9 flex items-center justify-center gap-1.5 border-r border-gray-300 px-1 text-xs font-semibold transition-colors last:border-r-0 dark:border-gray-700"
        :class="[
          current === o.value ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300 flex-[1_0_auto]' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 flex-1',
        ]"
        @click="pick(o.value)"
      >
        <span :class="o.icon" class="shrink-0 text-sm" aria-hidden="true" />
        <span class="truncate" :class="current === o.value ? '' : 'ff-label'">{{ o.label }}</span>
        <span class="tabular-nums opacity-70">{{ o.count }}</span>
        <span
          v-if="o.value === 'done' && finished.stale.length"
          class="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-500"
          :aria-label="t('components.shlagemon.FinishedFilter.attention')"
        />
      </button>
    </div>
    <button
      v-tooltip.bottom="`${t('components.shlagemon.FinishedFilter.fav')} · ${finished.favorites.length}`"
      type="button"
      :aria-pressed="starred"
      :aria-label="`${t('components.shlagemon.FinishedFilter.fav')} ${finished.favorites.length}`"
      class="star-toggle h-9 min-w-9 flex shrink-0 items-center justify-center gap-1 border rounded-lg px-2 text-xs font-semibold transition-colors"
      :class="starred ? 'border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300' : 'border-gray-300 bg-white text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'"
      @click="toggleStar"
    >
      <span :class="starred ? 'i-carbon:star-filled' : 'i-carbon:star'" class="text-base text-amber-500" aria-hidden="true" />
      <span class="tabular-nums opacity-70">{{ finished.favorites.length }}</span>
    </button>
    <button
      v-if="props.manage"
      v-tooltip="t('components.shlagemon.FinishedFilter.manage')"
      type="button"
      class="relative h-9 w-9 flex shrink-0 items-center justify-center border border-gray-300 rounded-lg bg-white text-lg text-gray-700 dark:border-gray-700 dark:bg-gray-900 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800"
      :aria-label="t('components.shlagemon.FinishedFilter.manage')"
      @click="finished.open()"
    >
      <span class="i-carbon:overflow-menu-horizontal" aria-hidden="true" />
      <span
        v-if="finished.suggestions.length && !finished.snoozed"
        class="absolute right-1 top-1 h-2 w-2 rounded-full bg-brand-500"
        aria-hidden="true"
      />
    </button>
  </div>
</template>

<style scoped>
/* Libellé complet des segments inactifs seulement quand la barre est assez large (le panneau PC est étroit). */
.finished-filter {
  container-type: inline-size;
}
.ff-label {
  display: none;
}
@container (min-width: 26rem) {
  .ff-label {
    display: inline;
  }
}
</style>
