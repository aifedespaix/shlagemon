<script setup lang="ts">
import type { DojoStat } from '~/utils/dojo'
import { DOJO_STATS, statsAtRarity } from '~/utils/dojo'

/**
 * Ce que gagne le Shlagémon : les statistiques de base (avant niveau) à la
 * rareté actuelle et à la rareté visée. La barre est graduée jusqu'à la valeur
 * qu'aurait la stat à la rareté 100, donc elle montre aussi la marge restante.
 */
const props = defineProps<{
  current: number
  target: number
}>()

const { t, n } = useI18n()

const ICONS: Record<DojoStat, string> = {
  hp: 'i-carbon-favorite',
  attack: 'i-carbon-fire',
  defense: 'i-carbon-security',
  smelling: 'i-carbon-cloud',
}
const LABELS: Record<DojoStat, string> = {
  hp: 'components.shlagemon.Detail.hp',
  attack: 'components.shlagemon.Detail.attack',
  defense: 'components.shlagemon.Detail.defense',
  smelling: 'components.shlagemon.Detail.smell',
}

const rows = computed(() => {
  const from = statsAtRarity(props.current)
  const to = statsAtRarity(Math.max(props.current, props.target))
  const max = statsAtRarity(100)
  return DOJO_STATS.map(key => ({
    key,
    from: from[key],
    to: to[key],
    gain: to[key] - from[key],
    fromPct: (from[key] / max[key]) * 100,
    toPct: (to[key] / max[key]) * 100,
  }))
})
</script>

<template>
  <section class="flex flex-col gap-2 border border-gray-200 rounded-2xl bg-white p-3 dark:border-gray-700 dark:bg-gray-800" aria-labelledby="dojo-stats">
    <h3 id="dojo-stats" class="text-sm font-bold">
      {{ t('components.dojo.StatsCompare.title') }}
    </h3>
    <ul class="flex flex-col gap-2">
      <li v-for="row in rows" :key="row.key" class="grid grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5 text-sm">
        <span :class="ICONS[row.key]" class="text-gray-500 dark:text-gray-400" aria-hidden="true" />
        <div class="flex items-baseline justify-between gap-2">
          <span>{{ t(LABELS[row.key]) }}</span>
          <span class="tabular-nums">
            <span class="text-gray-600 dark:text-gray-300">{{ n(row.from) }}</span>
            <template v-if="row.gain > 0">
              <span class="i-carbon-arrow-right mx-1 inline-block align-middle text-gray-400" aria-hidden="true" />
              <span class="font-bold">{{ n(row.to) }}</span>
              <span class="ml-1 text-xs text-brand-ink font-semibold">+{{ n(row.gain) }}</span>
            </template>
          </span>
        </div>
        <span />
        <div class="relative h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
          <div class="stats-gain absolute inset-y-0 left-0 rounded-full" :style="{ width: `${row.toPct}%` }" />
          <div class="absolute inset-y-0 left-0 rounded-full bg-gray-500 dark:bg-gray-400" :style="{ width: `${row.fromPct}%` }" />
        </div>
      </li>
    </ul>
    <p class="text-xs text-gray-600 dark:text-gray-300">
      {{ t('components.dojo.StatsCompare.hint') }}
    </p>
  </section>
</template>

<style scoped>
.stats-gain {
  background-color: rgb(var(--brand-300, 196 181 253));
  background-image: repeating-linear-gradient(
    135deg,
    rgb(var(--brand-600, 124 58 237) / 0.55) 0 4px,
    transparent 4px 8px
  );
}
</style>
