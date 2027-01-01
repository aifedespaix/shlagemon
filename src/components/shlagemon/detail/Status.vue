<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { odorElixir } from '~/data/items'
import { looksShiny } from '~/utils/shiny'

/** Pastilles d'état d'un Shlagémon (principal, shiny, ultra, élixir, malade, occupé), à mettre dans une liste. */
defineProps<{
  mon: DexShlagemon
  isActive: boolean
  isSick: boolean
  /** Texte de l'activité en cours, sinon « Occupé ». */
  activityText?: string
}>()
const { t } = useI18n()
</script>

<template>
  <ShlagemonDetailChip v-if="isActive" tone="bg-brand/15 text-brand-ink">
    <span i-carbon-star-filled /> {{ t('components.shlagemon.Detail.main') }}
  </ShlagemonDetailChip>
  <ShlagemonDetailChip v-if="looksShiny(mon)" tone="bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300">
    <span class="i-mdi:star-four-points" /> {{ t('components.shlagemon.Detail.shiny') }}
  </ShlagemonDetailChip>
  <ShlagemonDetailChip v-if="mon.ultraUnlocked" tone="bg-violet-500/15 text-violet-700 dark:text-violet-300">
    <span class="i-mdi:star-four-points" /> {{ t('components.shlagemon.Detail.ultraChip') }}
  </ShlagemonDetailChip>
  <ShlagemonDetailChip v-if="mon.rarityFollowsLevel" v-tooltip="t('components.shlagemon.Detail.odorElixirTip')" tone="bg-yellow-500/15 text-yellow-700 dark:text-yellow-300">
    <span :class="[odorElixir.icon, odorElixir.iconClass]" /> {{ t('components.shlagemon.Detail.odorElixir') }}
  </ShlagemonDetailChip>
  <ShlagemonDetailChip v-if="isSick" tone="bg-red-500/15 text-red-700 dark:text-red-300">
    <span i-carbon-warning /> {{ t('components.shlagemon.Detail.sick') }}
  </ShlagemonDetailChip>
  <ShlagemonDetailChip v-if="mon.busy" tone="bg-amber-500/15 text-amber-700 dark:text-amber-300">
    <span i-carbon-time /> {{ activityText ?? t('components.shlagemon.Detail.busy') }}
  </ShlagemonDetailChip>
</template>
