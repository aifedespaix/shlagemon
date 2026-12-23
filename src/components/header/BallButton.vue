<script setup lang="ts">
import { balls } from '~/data/items/shlageball'
import { formatCompact, formatExact } from '~/utils/formatCompact'

/**
 * La ball en main. Sur téléphone elle tient lieu de logo (sans boîte autour,
 * un petit chevron dit qu'on peut toucher) ; sur grand écran elle est rangée
 * avec les actions. La toucher ouvre le choix de ball.
 */
const props = defineProps<{
  variant: 'logo' | 'action'
  /** Affiche le nom de la ball (grand écran large). */
  named?: boolean
}>()

const ballStore = useBallStore()
const inventory = useInventoryStore()
const { t, locale } = useI18n()

const count = computed(() => ballStore.current
  ? inventory.items[ballStore.current] ?? 0
  : 0)
const name = computed(() => t((balls.find(b => b.id === ballStore.current) ?? balls[0]).name))
const label = computed(() => t('components.header.BallButton.label', {
  ball: name.value,
  n: formatExact(count.value, locale.value),
}))
</script>

<template>
  <button
    v-tooltip.bottom="label"
    type="button"
    class="shrink-0 cursor-pointer outline-none transition focus-visible:ring-2 focus-visible:ring-brand-500"
    :class="props.variant === 'logo'
      ? 'h-11 w-12 flex flex-col items-center justify-center rounded-xl active:scale-90 active:bg-black/10 dark:active:bg-white/10'
      : 'h-8 flex items-center gap-1.5 rounded-lg pl-1.5 pr-2 text-sm font-bold bg-brand-500/10 ring-1 ring-inset ring-brand-500/40 hover:bg-brand-500/20 active:scale-95'"
    aria-haspopup="dialog"
    :aria-label="label"
    data-test="header-ball"
    @click="ballStore.open()"
  >
    <BallIcon
      :ball="ballStore.current"
      :class="[props.variant === 'logo' ? 'h-8 w-8 -mt-0.5' : 'h-5.5 w-5.5', count > 0 ? '' : 'saturate-0 op-60']"
    />
    <template v-if="props.variant === 'logo'">
      <span class="flex items-center gap-0.5 text-[10px] font-bold leading-none font-mono tabular-nums -mt-0.5">
        {{ formatCompact(count, locale) }}
        <span class="i-carbon-chevron-down text-[9px] op-60" aria-hidden="true" />
      </span>
    </template>
    <template v-else>
      <span class="whitespace-nowrap tabular-nums">
        <span v-if="props.named" class="mr-1">{{ name }}</span>×{{ formatCompact(count, locale) }}
      </span>
      <span class="i-carbon-chevron-down text-xs op-60" aria-hidden="true" />
    </template>
  </button>
</template>
