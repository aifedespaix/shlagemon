<script setup lang="ts">
import { formatCompact, formatExact } from '~/utils/formatCompact'

/**
 * Prix d'une prestation : montant, repère en victoires (la vraie mesure du
 * prix, qui suit la meilleure zone débloquée) et, s'il manque de l'argent, la
 * somme manquante.
 */
const props = defineProps<{
  /** Prix en Shlagidolars. */
  amount: number
  /** Prix exprimé en victoires de la meilleure zone sauvage débloquée. */
  wins: number
  /** Argent du joueur. */
  budget: number
}>()

const { t, locale } = useI18n()
const missing = computed(() => Math.max(0, props.amount - props.budget))
const winsLabel = computed(() => formatExact(Math.max(1, Math.round(props.wins)), locale.value))
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex flex-wrap items-baseline justify-between gap-x-3">
      <span class="text-sm text-gray-600 dark:text-gray-300">{{ t('components.ui.CostBlock.price') }}</span>
      <UiCurrencyAmount :amount="amount" currency="shlagidolar" compact class="text-lg font-bold" />
    </div>
    <p class="text-right text-xs text-gray-600 dark:text-gray-300">
      {{ t('components.ui.CostBlock.wins', { n: winsLabel }, Math.max(1, Math.round(wins))) }}
    </p>
    <p v-if="missing > 0" class="text-right text-xs text-red-700 font-semibold dark:text-red-400" role="status">
      {{ t('components.ui.CostBlock.missing', { amount: formatCompact(missing, locale) }) }}
    </p>
  </div>
</template>
