<script setup lang="ts">
import { formatCompact } from '~/utils/formatCompact'

/**
 * What the player holds: shares, average price paid, value, and the gain or
 * loss against that average price, in Shlagidolars and in percent.
 */
const { t, locale } = useI18n()
const market = useEtronStore()

const nf = computed(() => ({
  format: (n: number) => formatCompact(n, locale.value, 2),
}))
function signed(n: number) {
  return `${n >= 0
    ? '+'
    : '−'}${nf.value.format(Math.abs(n))}`
}

const holding = computed(() => market.shares > 0)
const share = computed(() => market.average > 0
  ? market.price / market.average - 1
  : 0)
const tone = computed(() => !holding.value
  ? 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
  : market.gain >= 0
    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
    : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300')
</script>

<template>
  <section class="flex flex-col gap-2 border border-gray-200 rounded-lg bg-white p-3 dark:border-gray-700 dark:bg-gray-900" :aria-label="t('components.pc.etron.Position.title')">
    <h3 class="text-[11px] text-gray-500 font-semibold tracking-wide uppercase dark:text-gray-400">
      {{ t('components.pc.etron.Position.title') }}
    </h3>
    <div class="flex items-baseline justify-between gap-2 rounded-md px-2.5 py-2" :class="tone">
      <span class="flex flex-col">
        <span class="text-[11px]">{{ holding ? t('components.pc.etron.Position.gain') : t('components.pc.etron.Position.none') }}</span>
        <span class="flex items-center gap-1 text-xl font-semibold font-mono tabular-nums">
          {{ holding ? signed(market.gain) : '–' }}
          <span v-if="holding" class="text-xs font-normal">SD</span>
        </span>
      </span>
      <span v-if="holding" class="text-base font-semibold font-mono tabular-nums">
        {{ market.gain >= 0 ? '▲' : '▼' }} {{ `${share >= 0 ? '+' : '−'}${Math.abs(share * 100).toFixed(1)}` }} %
      </span>
    </div>
    <dl class="grid grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-1 text-[13px]">
      <dt class="text-gray-500 dark:text-gray-400">
        {{ t('components.pc.etron.Position.shares') }}
      </dt>
      <dd class="text-right font-medium font-mono tabular-nums">
        {{ formatCompact(market.shares, locale) }}
      </dd>
      <dt class="text-gray-500 dark:text-gray-400">
        {{ t('components.pc.etron.Position.average') }}
      </dt>
      <dd class="text-right text-amber-700 font-medium font-mono tabular-nums dark:text-amber-400">
        {{ holding ? nf.format(market.average) : '–' }}
      </dd>
      <dt class="text-gray-500 dark:text-gray-400">
        {{ t('components.pc.etron.Position.price') }}
      </dt>
      <dd class="text-right font-medium font-mono tabular-nums">
        {{ nf.format(market.price) }}
      </dd>
      <dt class="text-gray-500 dark:text-gray-400">
        {{ t('components.pc.etron.Position.value') }}
      </dt>
      <dd class="text-right font-medium font-mono tabular-nums">
        {{ nf.format(market.value) }}
      </dd>
      <dt class="text-gray-500 dark:text-gray-400">
        {{ t('components.pc.etron.Position.net', { fee: 3 }) }}
      </dt>
      <dd class="text-right font-medium font-mono tabular-nums">
        {{ formatCompact(market.netValue, locale) }}
      </dd>
    </dl>
  </section>
</template>
