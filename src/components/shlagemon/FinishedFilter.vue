<script setup lang="ts">
import type { DexStatus } from '~/stores/dexFilter'

/**
 * Dossiers du Shlagédex, comme une boîte mail : En cours (défaut), Terminés
 * (la boîte d'archives) ou Tout. Le « ⋯ » ouvre la gestion (règles, remise en masse).
 */
const props = withDefaults(defineProps<{
  /** Statut contrôlé par le parent (modales) ; sinon celui du Shlagédex. */
  modelValue?: DexStatus
  /** Affiche le « ⋯ » de gestion (réservé au panneau Shlagédex). */
  manage?: boolean
}>(), { modelValue: undefined, manage: true })
const emit = defineEmits<{ 'update:modelValue': [value: DexStatus] }>()
const { t } = useI18n()
const filter = useDexFilterStore()
const current = computed(() => props.modelValue ?? filter.status)
function pick(v: DexStatus) {
  if (props.modelValue !== undefined)
    emit('update:modelValue', v)
  else
    filter.status = v
}
const dex = useShlagedexStore()
const finished = useDexFinishedStore()

const doneCount = computed(() => finished.finished.length)
const options = computed(() => [
  {
    value: 'open' as const,
    icon: 'i-carbon:in-progress',
    label: t('components.shlagemon.FinishedFilter.open'),
    count: dex.shlagemons.length - doneCount.value,
  },
  {
    value: 'done' as const,
    icon: 'i-carbon:checkmark-filled',
    label: t('components.shlagemon.FinishedFilter.done'),
    count: doneCount.value,
  },
  {
    value: 'fav' as const,
    icon: 'i-carbon:star-filled text-amber-500',
    label: t('components.shlagemon.FinishedFilter.fav'),
    count: finished.favorites.length,
  },
  {
    value: 'all' as const,
    icon: 'i-carbon:grid',
    label: t('components.shlagemon.FinishedFilter.all'),
    count: dex.shlagemons.length,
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
