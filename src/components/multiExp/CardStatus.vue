<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Ce que ce Shlagémon gagne (ou pourquoi il ne gagne rien), sur sa carte en
 * mode Multi-EXP, avec sa fatigue.
 */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const store = useMultiExpStore()
const fatigue = useFatigueStore()

const need = computed(() => store.levelsToEligible(props.mon))
const state = computed(() => {
  // Coupé : ni part ni raison, seulement « en pause » sur ceux de l'équipe.
  if (store.paused) {
    return store.isMember(props.mon.id)
      ? 'paused'
      : null
  }
  const status = store.status(props.mon)
  if (status === 'principal' || need.value > 0)
    return null
  if (fatigue.exhausted(props.mon))
    return 'exhausted'
  if (status === 'gains') {
    return store.isMember(props.mon.id)
      ? 'gains'
      : null
  }
  return status
})
const share = computed(() => Math.round(store.sharePercent * 10) / 10)
</script>

<template>
  <span class="flex flex-wrap items-center gap-1">
    <MultiExpLevelGap :mon="mon" />
    <span v-if="state === 'gains'" class="pill bg-pink-600/15 text-pink-800 dark:bg-pink-400/25 dark:text-pink-200">
      {{ t('components.multiExp.CardStatus.gains', { share }) }}
    </span>
    <span v-else-if="state === 'paused'" class="pill bg-slate-500/20 text-slate-700 dark:text-slate-300">
      {{ t('components.multiExp.CardStatus.paused') }}
    </span>
    <span v-else-if="state" class="pill bg-red-600/10 text-red-800 dark:bg-red-400/20 dark:text-red-200">
      {{ t(`components.multiExp.CardStatus.${state}`) }}
    </span>
    <ShlagemonFatigueBar v-if="store.isMember(mon.id)" :mon="mon" class="w-full" />
  </span>
</template>

<style scoped>
.pill {
  border-radius: 999px;
  padding: 0.05rem 0.45rem;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.25;
}
</style>
