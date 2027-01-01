<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { looksShiny } from '~/utils/shiny'

/** En-tête identité : rareté, nom, niveau, sexe (la croix du gabarit flotte à droite). */
defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
</script>

<template>
  <header class="flex items-center gap-3 px-4 pb-3 pr-16 pt-4 sm:pt-5">
    <ShlagemonRarityInfo :rarity="mon.rarity" class="shrink-0" />
    <div class="min-w-0">
      <h2 class="truncate text-xl font-bold leading-tight">
        <span :class="looksShiny(mon) ? 'shiny-text' : ''">{{ t(mon.base.name) }}</span>
      </h2>
      <p class="flex flex-wrap items-center gap-x-2 text-sm text-gray-500 dark:text-gray-400">
        <span class="text-gray-700 font-semibold dark:text-gray-200">{{ t('components.shlagemon.Detail.level', { n: mon.lvl }) }}</span>
        <span v-if="mon.sex" :aria-label="t(`components.shlagemon.Detail.sex.${mon.sex}`)">
          <span :class="mon.sex === 'male' ? 'i-carbon-gender-male' : 'i-carbon-gender-female'" class="align-text-bottom" />
        </span>
        <slot />
      </p>
    </div>
  </header>
</template>
