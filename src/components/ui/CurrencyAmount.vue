<script setup lang="ts">
import IconShlagidiamond from '~/components/icon/Shlagidiamond.vue'
import IconShlagidolar from '~/components/icon/Shlagidolar.vue'
import IconShlagpur from '~/components/icon/Shlagpur.vue'
import AnimatedNumber from '~/components/ui/AnimatedNumber.vue'
import { playMotion } from '~/utils/motion'

const props = defineProps<{
  amount: number
  currency: 'shlagidolar' | 'shlagidiamond' | 'shlagpur'
  /** Notation compacte (12,3 k, 56 M…) */
  compact?: boolean
  /** Pas de bulle propre (le parent en fournit une) */
  noTooltip?: boolean
}>()

const { t, locale } = useI18n()
const currencyName = computed(() => {
  const base = t(`components.ui.CurrencyAmount.${props.currency}`)
  if (props.currency === 'shlagpur')
    return base
  return props.amount > 1
    ? `${base}s`
    : base
})
const root = ref<HTMLElement | null>(null)

// Petit « pop » à chaque gain pour que la récompense se voie aussi dans la barre.
watch(() => props.amount, (next, prev) => {
  if (next > prev) {
    playMotion(root.value, [
      { transform: 'scale(1)' },
      { transform: 'scale(1.25)', offset: 0.35 },
      { transform: 'scale(1)' },
    ], { duration: 300, easing: 'ease-out' })
  }
})

const icon = computed(() => {
  if (props.currency === 'shlagidiamond')
    return IconShlagidiamond
  if (props.currency === 'shlagpur')
    return IconShlagpur
  return IconShlagidolar
})
</script>

<template>
  <span ref="root" v-tooltip="noTooltip ? undefined : currencyName" class="inline-flex items-center gap-1">
    <component :is="icon" class="h-3.5 w-3.5 sm:h-4 sm:w-4" />
    <AnimatedNumber class="font-bold" :value="amount" :compact="compact" :locale="locale" />
  </span>
</template>
