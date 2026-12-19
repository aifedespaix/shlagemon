<script setup lang="ts">
import type { EggType } from '~/stores/egg'
import type { DexShlagemon } from '~/type/shlagemon'
import { eggColorClass } from '~/constants/egg'
import { baseShlagemons } from '~/data/shlagemons'
import { BREEDING_DURATION_MS, breedingWins } from '~/utils/breeding'
import { durationMinutes, hatchDurationForRarity } from '~/utils/egg'
import { findRootAncestorId } from '~/utils/shlagemon-ancestor'

/**
 * Formulaire d'un nouvel élevage, en trois temps lisibles d'un coup d'œil :
 * le parent confié, la durée du travail de Norman, l'œuf qui en sort (même
 * rareté que le parent, espèce de base de sa lignée), puis le prix.
 */
const props = defineProps<{
  /** Parent choisi, s'il y en a un. */
  mon: DexShlagemon | null
  /** Prix de l'élevage. */
  cost: number
  /** Argent du joueur. */
  budget: number
  /** Un élevage du même type d'œuf est déjà en cours. */
  typeBusy: boolean
}>()

const emit = defineEmits<{
  (e: 'select'): void
  (e: 'start'): void
}>()

const { t } = useI18n()
const isKnown = useKnownShlagemon()

const eggType = computed<EggType | null>(() => props.mon ? props.mon.base.types[0].id as EggType : null)
const typeLabel = computed(() => props.mon
  ? t(props.mon.base.types[0].name) as string
  : '')

/** Espèce de l'œuf : la racine de la lignée du parent. */
const ancestor = computed(() => {
  if (!props.mon)
    return null
  const id = findRootAncestorId(props.mon.base.id)
  return baseShlagemons.find(b => b.id === id) ?? props.mon.base
})

const eggName = computed(() => {
  const a = ancestor.value
  if (!a)
    return t('components.breeding.Composer.eggPlaceholder') as string
  return isKnown(a.id)
    ? t('common.eggOf', {
      name: t(a.name),
    }) as string
    : t('common.eggUnknown') as string
})

const hatchMinutes = computed(() => props.mon
  ? durationMinutes(hatchDurationForRarity(props.mon.rarity))
  : 0)
const workMinutes = durationMinutes(BREEDING_DURATION_MS)
const wins = computed(() => props.mon
  ? breedingWins(props.mon.rarity)
  : 0)
const canStart = computed(() => Boolean(props.mon) && !props.typeBusy && props.budget >= props.cost)
</script>

<template>
  <section class="flex flex-col gap-3 border border-gray-200 rounded-2xl bg-white p-3 dark:border-gray-700 dark:bg-gray-800" aria-labelledby="breeding-new">
    <h3 id="breeding-new" class="text-sm font-bold">
      {{ t('components.breeding.Composer.title') }}
    </h3>

    <div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-1.5">
      <!-- 1. Parent -->
      <button
        type="button"
        class="min-h-40 flex flex-col items-center justify-center gap-1 border rounded-xl p-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-brand-600"
        :class="mon
          ? 'border-gray-200 bg-gray-50 hover:border-brand-600 dark:border-gray-600 dark:bg-gray-900'
          : 'border-dashed border-gray-400 hover:border-brand-600 dark:border-gray-500'"
        :aria-label="mon ? t('components.breeding.Composer.change', { name: t(mon.base.name) }) : t('components.breeding.Composer.choose')"
        @click="emit('select')"
      >
        <template v-if="mon">
          <span class="h-16 w-16 flex shrink-0"><ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="h-full w-full object-contain" /></span>
          <span class="max-w-full text-sm font-semibold leading-tight">{{ t(mon.base.name) }}</span>
          <span class="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300">
            <ShlagemonRarity :rarity="mon.rarity" small />
            {{ t('components.breeding.Composer.level', { n: mon.lvl }) }}
          </span>
          <span class="text-xs font-medium" :class="eggType ? eggColorClass(eggType) : ''">{{ typeLabel }}</span>
        </template>
        <template v-else>
          <span class="i-carbon:add-large h-8 w-8 text-gray-500 dark:text-gray-400" aria-hidden="true" />
          <span class="text-sm font-semibold">{{ t('components.breeding.Composer.choose') }}</span>
          <span class="text-xs text-gray-600 dark:text-gray-300">{{ t('components.breeding.Composer.parent') }}</span>
        </template>
      </button>

      <!-- 2. Travail de Norman -->
      <div class="w-14 flex flex-col items-center justify-center gap-0.5 text-gray-600 dark:text-gray-300" aria-hidden="true">
        <span class="i-carbon:arrow-right h-6 w-6" />
        <span class="i-carbon:time h-4 w-4" />
        <span class="text-xs font-bold tabular-nums">{{ workMinutes }} min</span>
      </div>

      <!-- 3. Œuf -->
      <div
        class="min-h-40 flex flex-col items-center justify-center gap-1 border rounded-xl p-2 text-center"
        :class="mon ? 'border-gray-200 bg-gray-50 dark:border-gray-600 dark:bg-gray-900' : 'border-dashed border-gray-300 dark:border-gray-600'"
      >
        <span class="i-game-icons:cosmic-egg h-14 w-14" :class="mon && eggType ? eggColorClass(eggType) : 'text-gray-300 dark:text-gray-600'" aria-hidden="true" />
        <span class="max-w-full text-sm font-semibold leading-tight" :class="mon ? '' : 'text-gray-500 dark:text-gray-400'">{{ eggName }}</span>
        <template v-if="mon">
          <span class="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300">
            <ShlagemonRarity :rarity="mon.rarity" small />
            {{ t('components.breeding.Composer.sameRarity') }}
          </span>
          <span class="text-xs text-gray-600 dark:text-gray-300">{{ t('components.breeding.Composer.hatch', { n: hatchMinutes }) }}</span>
        </template>
      </div>
    </div>

    <p class="text-xs text-gray-600 leading-snug dark:text-gray-300">
      {{ t('components.breeding.Composer.explain') }}
    </p>

    <p
      v-if="typeBusy"
      class="flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
      role="status"
    >
      <span class="i-carbon:information mt-0.5 shrink-0 text-base" aria-hidden="true" />
      {{ t('components.breeding.Composer.typeBusy') }}
    </p>

    <template v-if="mon && !typeBusy">
      <UiCostBlock :amount="cost" :wins="wins" :budget="budget" />
    </template>

    <UiButton
      variant="plain"
      tone="brand"
      size="lg"
      block
      native-type="button"
      :disabled="!canStart"
      @click="emit('start')"
    >
      {{ t('components.breeding.Composer.start') }}
    </UiButton>
  </section>
</template>
