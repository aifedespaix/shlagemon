<script setup lang="ts">
import type { ImplantId } from '~/utils/implants'
import { formatCompact, formatExact } from '~/utils/formatCompact'
import { implantCost, implantEffect, maxAffordable, winsToAfford } from '~/utils/implants'

/**
 * One implant of the Giga-Usine for the selected Shlagémon: its level, the
 * effect now and after the next level, the price (with how many wins it is
 * worth in the best wild zone) and the buttons to buy one level or as many
 * as the wallet allows.
 */
const props = defineProps<{
  /** Implant shown. */
  implant: ImplantId
  /** Current level of the implant on the selected Shlagémon. */
  level: number
  /** Money the player owns. */
  budget: number
  /** Level cap of the best wild zone unlocked, for the "wins" hint. */
  highestWildLevel: number
  /** Current value of the stat the implant boosts, once every bonus applies. */
  statValue?: number
  /** Disables buying (the Shlagémon is busy). */
  disabled?: boolean
}>()

const emit = defineEmits<{
  /** Buy one level, or as many as the wallet allows. */
  (e: 'buy', count: 1 | 'max'): void
}>()

const { t, locale } = useI18n()

const META = {
  attack: { icon: 'i-mdi:arm-flex', tone: 'text-red-600 bg-red-100 dark:text-red-300 dark:bg-red-900/50' },
  defense: { icon: 'i-mdi:car-side', tone: 'text-sky-600 bg-sky-100 dark:text-sky-300 dark:bg-sky-900/50' },
  vitality: { icon: 'i-mdi:battery-charging-high', tone: 'text-green-600 bg-green-100 dark:text-green-300 dark:bg-green-900/50' },
  crit: { icon: 'i-mdi:chip', tone: 'text-violet-600 bg-violet-100 dark:text-violet-300 dark:bg-violet-900/50' },
} as const satisfies Record<ImplantId, { icon: string, tone: string }>

const meta = computed(() => META[props.implant])
const base = computed(() => `components.factory.ImplantCard.implants.${props.implant}`)

const nextCost = computed(() => implantCost(props.level))
const affordable = computed(() => maxAffordable(props.level, props.budget))
const canBuy = computed(() => !props.disabled && affordable.value.count > 0)
const wins = computed(() => winsToAfford(nextCost.value, props.highestWildLevel))

function formatEffect(level: number): string {
  const value = implantEffect(props.implant, level)
  return props.implant === 'crit'
    ? `${formatExact(value, locale.value, 1)} %`
    : `+${formatExact(value, locale.value)} %`
}

const now = computed(() => formatEffect(props.level))
const next = computed(() => formatEffect(props.level + 1))
const missing = computed(() => Math.max(0, nextCost.value - props.budget))
</script>

<template>
  <article
    class="flex flex-col gap-2 border border-gray-200 rounded-2xl bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800"
    :aria-labelledby="`implant-${implant}-title`"
  >
    <header class="flex items-start gap-2">
      <span class="h-10 w-10 flex shrink-0 items-center justify-center rounded-xl" :class="meta.tone">
        <span class="h-6 w-6" :class="meta.icon" aria-hidden="true" />
      </span>
      <div class="min-w-0 flex-1">
        <h3 :id="`implant-${implant}-title`" class="text-sm font-bold leading-tight">
          {{ t(`${base}.name`) }}
        </h3>
        <p class="text-xs text-gray-500 leading-snug italic dark:text-gray-400">
          {{ t(`${base}.tagline`) }}
        </p>
      </div>
      <span
        class="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold font-mono dark:bg-gray-700"
        :aria-label="t('components.factory.ImplantCard.levelLabel', { n: level })"
      >
        {{ t('components.factory.ImplantCard.level', { n: level }) }}
      </span>
    </header>

    <dl class="grid grid-cols-[auto_1fr] items-baseline gap-x-2 gap-y-0.5 text-sm">
      <dt class="text-gray-500 dark:text-gray-400">
        {{ t(`${base}.effect`) }}
      </dt>
      <dd class="font-semibold tabular-nums">
        {{ now }}
        <span class="i-mdi:arrow-right mx-0.5 inline-block align-middle text-gray-400" aria-hidden="true" />
        <span class="sr-only">{{ t('components.factory.ImplantCard.then') }}</span>
        <span class="text-green-600 dark:text-green-400">{{ next }}</span>
      </dd>
      <template v-if="statValue !== undefined">
        <dt class="text-gray-500 dark:text-gray-400">
          {{ t(`${base}.stat`) }}
        </dt>
        <dd class="tabular-nums">
          {{ formatExact(statValue, locale) }}
        </dd>
      </template>
    </dl>

    <div class="mt-auto flex flex-col gap-1">
      <div class="flex flex-wrap items-center justify-between gap-x-2 text-xs text-gray-500 dark:text-gray-400">
        <span class="flex items-center gap-1">
          {{ t('components.factory.ImplantCard.nextLevel') }}
          <UiCurrencyAmount :amount="nextCost" currency="shlagidolar" compact class="text-gray-900 font-semibold dark:text-gray-100" />
        </span>
        <span>{{ t('components.factory.ImplantCard.wins', { n: formatExact(wins, locale) }, wins) }}</span>
      </div>
      <div class="flex gap-2">
        <UiButton
          class="flex-1"
          variant="tonal"
          tone="brand"
          size="sm"
          :disabled="!canBuy"
          :aria-label="t('components.factory.ImplantCard.buyOneLabel', { name: t(`${base}.name`), cost: formatCompact(nextCost, locale) })"
          @click="emit('buy', 1)"
        >
          {{ t('components.factory.ImplantCard.buyOne') }}
        </UiButton>
        <UiButton
          class="flex-1"
          variant="plain"
          tone="brand"
          size="sm"
          :disabled="!canBuy || affordable.count < 2"
          :aria-label="t('components.factory.ImplantCard.buyMaxLabel', { name: t(`${base}.name`), n: affordable.count, cost: formatCompact(affordable.cost, locale) })"
          @click="emit('buy', 'max')"
        >
          {{ affordable.count > 1 ? t('components.factory.ImplantCard.buyMax', { n: affordable.count }) : t('components.factory.ImplantCard.max') }}
        </UiButton>
      </div>
      <p v-if="!disabled && missing > 0" class="text-center text-xs text-red-600 dark:text-red-400">
        {{ t('components.factory.ImplantCard.missing', { amount: formatCompact(missing, locale) }) }}
      </p>
    </div>
  </article>
</template>
