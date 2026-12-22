<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { GENE_STATS } from '~/utils/genes'
import { IMPLANT_IDS } from '~/utils/implants'

/** Attaque, défense et puanteur comparées entre elles (la plus haute = barre pleine) ; implants en option. */
const props = defineProps<{ mon: DexShlagemon, showImplants?: boolean }>()
const { t } = useI18n()

const stats = computed(() => {
  const m = props.mon
  const rows = [
    {
      key: 'attack',
      label: t('components.shlagemon.Detail.attack'),
      value: m.attack,
      icon: 'i-carbon-fire',
    },
    {
      key: 'defense',
      label: t('components.shlagemon.Detail.defense'),
      value: m.defense,
      icon: 'i-carbon-security',
    },
    {
      key: 'smell',
      label: t('components.shlagemon.Detail.smell'),
      value: m.smelling,
      icon: 'i-carbon-cloud',
    },
  ]
  const top = Math.max(1, ...rows.map(r => r.value))
  return rows.map(r => ({
    ...r,
    ratio: Math.max(0.06, r.value / top),
  }))
})

const genes = computed(() => {
  const g = props.mon.genes
  if (!g)
    return []
  const labels = {
    hp: t('components.shlagemon.Detail.hp'),
    attack: t('components.shlagemon.Detail.attack'),
    defense: t('components.shlagemon.Detail.defense'),
  }
  return GENE_STATS.map(key => ({
    key,
    label: labels[key],
    text: g[key] > 0
      ? `+${g[key]} %`
      : g[key] < 0
        ? `−${-g[key]} %`
        : '0 %',
    tone: g[key] > 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : g[key] < 0
        ? 'text-amber-600 dark:text-amber-400'
        : '',
  }))
})

const implants = computed(() => props.showImplants
  ? IMPLANT_IDS
      .map(id => ({ id, level: props.mon.implants?.[id] ?? 0 }))
      .filter(i => i.level > 0)
  : [])
</script>

<template>
  <ShlagemonDetailBlock :title="t('components.shlagemon.Detail.stats')">
    <ul class="flex flex-col gap-2">
      <li v-for="s in stats" :key="s.key" class="grid grid-cols-[1.25rem_5.5rem_1fr_auto] items-center gap-2 text-sm">
        <span :class="s.icon" class="text-gray-500 dark:text-gray-400" aria-hidden="true" />
        <span class="truncate">{{ s.label }}</span>
        <ShlagemonDetailBar small :ratio="s.ratio" :label="s.label" />
        <span class="min-w-10 text-right font-bold tabular-nums"><UiNum :value="s.value" /></span>
      </li>
    </ul>
    <p v-if="genes.length" v-tooltip="t('components.shlagemon.Detail.genesTip')" class="flex flex-wrap items-center gap-x-2.5 text-xs text-gray-500 dark:text-gray-400">
      <span class="font-bold uppercase">{{ t('components.shlagemon.Detail.genes') }}</span>
      <span v-for="g in genes" :key="g.key">{{ g.label }} <b class="tabular-nums" :class="g.tone">{{ g.text }}</b></span>
    </p>
    <ul v-if="implants.length" class="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
      <li class="text-gray-500 font-bold uppercase dark:text-gray-400">
        {{ t('components.shlagemon.Detail.implants') }}
      </li>
      <ShlagemonDetailChip v-for="i in implants" :key="i.id">
        {{ t(`components.factory.ImplantCard.implants.${i.id}.effect`) }} · {{ t('components.factory.ImplantCard.level', { n: i.level }) }}
      </ShlagemonDetailChip>
    </ul>
  </ShlagemonDetailBlock>
</template>
