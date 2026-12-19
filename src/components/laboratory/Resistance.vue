<script setup lang="ts">
import { resistanceMilestones } from '~/data/resistance'
import { allShlagemons } from '~/data/shlagemons'

/**
 * Paliers de la Résistance Shlag : une récompense tous les dix Shlagémons
 * niveau 200 / rareté 200. Montre le rang, le prochain palier et la liste.
 */
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const resistance = useResistanceStore()
const croa = useSpaceCroaStore()
const k = 'components.laboratory.Resistance'

function perkLabel(m: (typeof resistanceMilestones)[number]) {
  const p = m.perk
  switch (p.kind) {
    case 'shlagpur':
      return t(`${k}.perk.shlagpur`, { pct: p.pct })
    case 'masterDiscount':
      return t(`${k}.perk.masterDiscount`, { pct: p.pct })
    case 'masterBalls':
      return t(`${k}.perk.masterBalls`, { qty: p.qty })
    default:
      return t(`${k}.perk.${p.kind}`)
  }
}
</script>

<template>
  <UiModal v-model="open" :title="t(`${k}.title`)" size="md">
    <div class="flex flex-col gap-3 text-sm">
      <div class="flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 dark:bg-white/10">
        <div class="flex flex-col">
          <b>{{ t(`${k}.rank.r${resistance.rank}`) }}</b>
          <span class="text-xs opacity-70">{{ t(`${k}.count`, { n: resistance.maxedCount, total: allShlagemons.length }) }}</span>
        </div>
        <span v-if="resistance.next" class="text-xs opacity-70">{{ t(`${k}.next`, { n: resistance.next.count }) }}</span>
      </div>
      <p class="text-xs opacity-70">
        {{ t(`${k}.intro`) }}
      </p>
      <section v-if="resistance.croaUnlocked" class="flex flex-col gap-2 border rounded-xl p-3">
        <b>{{ t(`${k}.croa.title`) }}</b>
        <p class="text-xs opacity-70">
          {{ t(`${k}.croa.hint`) }}
        </p>
        <UiCheckBox v-model="croa.enabled">
          {{ t(`${k}.croa.enabled`) }}
        </UiCheckBox>
        <UiCheckBox v-model="croa.shinyOnly" :disabled="!croa.enabled">
          {{ t(`${k}.croa.shinyOnly`) }}
        </UiCheckBox>
        <UiCheckBox v-model="croa.upgradeOnly" :disabled="!croa.enabled">
          {{ t(`${k}.croa.upgradeOnly`) }}
        </UiCheckBox>
        <label class="flex flex-col gap-1 text-xs">
          <span>{{ t(`${k}.croa.minRarity`, { n: croa.minRarity }) }}</span>
          <input v-model.number="croa.minRarity" type="range" min="1" max="200" step="1" :disabled="!croa.enabled" class="w-full accent-brand">
        </label>
      </section>
      <ul class="flex flex-col gap-1.5">
        <li
          v-for="m in resistanceMilestones"
          :key="m.count"
          class="flex items-center gap-3 border rounded-lg px-3 py-2"
          :class="resistance.maxedCount >= m.count ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-300 opacity-70 dark:border-white/15'"
        >
          <b class="w-10 tabular-nums"><UiNum :value="m.count" /></b>
          <span class="min-w-0 flex-1">{{ perkLabel(m) }}</span>
          <span class="text-xs opacity-70">{{ t(`${k}.box.${m.box}`) }}</span>
          <span :class="resistance.maxedCount >= m.count ? 'i-carbon-checkmark-filled text-emerald-500' : 'i-carbon-locked'" />
        </li>
      </ul>
    </div>
  </UiModal>
</template>
