<script setup lang="ts">
import { DOJO_MAX_WINS_PER_POINT, dojoWinsForPoint } from '~/utils/dojo'

/**
 * Contenu de la modale « Comment ça marche ? » du dojo : trois étapes
 * illustrées, ce que donne la rareté et l'évolution du prix d'un point.
 */
const { t, n } = useI18n()

const steps = [
  { icon: 'i-carbon-user-avatar', key: 'choose' },
  { icon: 'i-carbon-chart-line-smooth', key: 'set' },
  { icon: 'i-carbon-checkmark-outline', key: 'collect' },
] as const

const SAMPLES = [1, 25, 50, 75, 99] as const
const prices = computed(() => SAMPLES.map(r => ({
  rarity: r,
  wins: Math.max(1, Math.round(dojoWinsForPoint(r))),
  ratio: dojoWinsForPoint(r) / DOJO_MAX_WINS_PER_POINT,
})))
</script>

<template>
  <div class="flex flex-col gap-4 text-sm">
    <ol class="flex flex-col gap-2">
      <li v-for="(step, i) in steps" :key="step.key" class="flex items-start gap-3 border border-gray-200 rounded-xl p-2 dark:border-gray-700">
        <span class="h-10 w-10 flex shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-ink dark:bg-brand-900/40" aria-hidden="true">
          <span class="h-6 w-6" :class="step.icon" />
        </span>
        <div class="min-w-0">
          <p class="font-semibold">
            {{ i + 1 }}. {{ t(`components.dojo.HowItWorks.steps.${step.key}.title`) }}
          </p>
          <p class="text-xs text-gray-600 leading-snug dark:text-gray-300">
            {{ t(`components.dojo.HowItWorks.steps.${step.key}.text`) }}
          </p>
        </div>
      </li>
    </ol>

    <section class="flex flex-col gap-1.5" aria-labelledby="dojo-how-rarity">
      <h3 id="dojo-how-rarity" class="font-bold">
        {{ t('components.dojo.HowItWorks.rarity.title') }}
      </h3>
      <p class="text-xs text-gray-600 leading-snug dark:text-gray-300">
        {{ t('components.dojo.HowItWorks.rarity.text') }}
      </p>
      <div class="flex items-center gap-2 text-xs font-bold tabular-nums" aria-hidden="true">
        <span>×1</span>
        <span class="h-2 flex-1 rounded-full from-gray-300 to-brand-600 bg-gradient-to-r dark:from-gray-600" />
        <span>×2</span>
      </div>
    </section>

    <section class="flex flex-col gap-1.5" aria-labelledby="dojo-how-price">
      <h3 id="dojo-how-price" class="font-bold">
        {{ t('components.dojo.HowItWorks.price.title') }}
      </h3>
      <p class="text-xs text-gray-600 leading-snug dark:text-gray-300">
        {{ t('components.dojo.HowItWorks.price.text') }}
      </p>
      <ul class="flex flex-col gap-1">
        <li v-for="row in prices" :key="row.rarity" class="grid grid-cols-[5.5rem_minmax(0,1fr)_4.5rem] items-center gap-2 text-xs">
          <span class="text-gray-600 dark:text-gray-300">{{ t('components.dojo.HowItWorks.price.at', { rarity: row.rarity }) }}</span>
          <span class="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
            <span class="block h-full rounded-full bg-brand-600" :style="{ width: `${Math.max(4, row.ratio * 100)}%` }" />
          </span>
          <span class="text-right font-semibold tabular-nums">{{ t('components.dojo.HowItWorks.price.wins', { n: n(row.wins) }, row.wins) }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>
