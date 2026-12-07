<script setup lang="ts">
import { rarityBoost } from '~/utils/dexFactory'
import { trainerRarityRange } from '~/utils/trainerRoster'

/**
 * Explains what rarity does, why zone kings outclass wild captures and how to
 * raise it. Values follow the player's progress (highest unlocked wild zone,
 * Multi-EXP availability).
 */
const { t, n } = useI18n()
const wildLevel = useWildLevelStore()
const multiExp = useMultiExpStore()

const kingRange = computed(() => trainerRarityRange(wildLevel.highestWildLevel, true))

/** Reference points of the rarity multiplier. */
const scale = [1, 50, 100] as const

function boostLabel(rarity: number) {
  return t('components.shlagemon.RarityGuide.boost', {
    x: n(rarityBoost(rarity), { maximumFractionDigits: 2 }),
  })
}
</script>

<template>
  <div class="flex flex-col gap-4 text-left text-sm leading-relaxed">
    <section class="flex flex-col gap-2" aria-labelledby="rarity-guide-what">
      <h3 id="rarity-guide-what" class="flex items-center gap-2 text-base font-bold">
        <span class="i-carbon-chart-multitype text-purple-500" aria-hidden="true" />
        {{ t('components.shlagemon.RarityGuide.what.title') }}
      </h3>
      <p>{{ t('components.shlagemon.RarityGuide.what.text') }}</p>
      <ul class="flex items-end justify-around gap-2 rounded-lg bg-gray-100 p-2 dark:bg-gray-800" :aria-label="t('components.shlagemon.RarityGuide.what.scale')">
        <li v-for="rarity in scale" :key="rarity" class="flex flex-col items-center gap-1">
          <ShlagemonRarity :rarity="rarity" small />
          <span class="text-xs font-bold tabular-nums">{{ boostLabel(rarity) }}</span>
        </li>
      </ul>
      <p class="text-xs text-gray-600 dark:text-gray-400">
        {{ t('components.shlagemon.RarityGuide.what.example') }}
      </p>
    </section>

    <section class="flex flex-col gap-2" aria-labelledby="rarity-guide-kings">
      <h3 id="rarity-guide-kings" class="flex items-center gap-2 text-base font-bold">
        <span class="i-mdi:crown text-amber-500" aria-hidden="true" />
        {{ t('components.shlagemon.RarityGuide.kings.title') }}
      </h3>
      <p>{{ t('components.shlagemon.RarityGuide.kings.text', { min: kingRange.min, max: kingRange.max }) }}</p>
    </section>

    <section class="flex flex-col gap-2" aria-labelledby="rarity-guide-farm">
      <h3 id="rarity-guide-farm" class="flex items-center gap-2 text-base font-bold">
        <span class="i-carbon-growth text-emerald-500" aria-hidden="true" />
        {{ t('components.shlagemon.RarityGuide.farm.title') }}
      </h3>
      <ol class="flex flex-col gap-2">
        <li class="flex gap-2">
          <span class="step" aria-hidden="true">1</span>
          <span>{{ t('components.shlagemon.RarityGuide.farm.duplicates') }}</span>
        </li>
        <li class="flex gap-2">
          <span class="step" aria-hidden="true">2</span>
          <span>{{ t('components.shlagemon.RarityGuide.farm.lowZones', { max: wildLevel.highestWildLevel }) }}</span>
        </li>
        <li class="flex gap-2">
          <span class="step" aria-hidden="true">3</span>
          <span>{{ multiExp.unlocked ? t('components.shlagemon.RarityGuide.farm.multiExp') : t('components.shlagemon.RarityGuide.farm.multiExpLocked') }}</span>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.step {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 1.4rem;
  height: 1.4rem;
  margin-top: 0.1rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 800;
  color: white;
  background: rgb(16 185 129);
}
</style>
