<script setup lang="ts">
import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'

export interface PodiumRow {
  key: string
  base: BaseShlagemon
  /** Présent : toucher la ligne ouvre sa fiche. */
  mon?: DexShlagemon
  value: string
}

const props = defineProps<{ title: string, rows: PodiumRow[] }>()

/** Marches affichées 2 - 1 - 3, lues 1, 2, 3 par un lecteur d'écran. */
const STEPS = [
  { order: 'order-2', step: 'h-11 bg-brand text-brand-on' },
  { order: 'order-1', step: 'h-8 bg-brand-500/15' },
  { order: 'order-3', step: 'h-7 bg-brand-500/15' },
]
const places = computed(() => props.rows.map((row, i) => ({ row, rank: i + 1, ...STEPS[i] })))

const { t } = useI18n()
const detail = useDexDetailModalStore()
const modal = useStatsStore()

/** La fiche s'ouvre à la place des statistiques. */
function open(mon: DexShlagemon) {
  modal.isVisible = false
  detail.open(mon)
}
</script>

<template>
  <StatsCard :title="title">
    <p v-if="!rows.length" class="text-xs opacity-60">
      {{ t('components.stats.Modal.empty') }}
    </p>
    <ol v-else class="flex items-end justify-center gap-1.5 text-center">
      <li v-for="place in places" :key="place.row.key" class="max-w-1/3 min-w-0 flex-1" :class="place.order">
        <component
          :is="place.row.mon ? 'button' : 'div'"
          :type="place.row.mon ? 'button' : undefined"
          class="w-full flex flex-col items-center rounded text-[11px]"
          :class="place.row.mon ? 'hover:bg-gray-100 dark:hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400' : ''"
          @click="place.row.mon && open(place.row.mon)"
        >
          <span class="block" :class="place.rank === 1 ? 'h-14 w-14' : 'h-11 w-11'">
            <ShlagemonImage :id="place.row.base.id" :alt="t(place.row.base.name)" :shiny="place.row.mon?.isShiny" class="object-contain" />
          </span>
          <span class="max-w-full truncate">{{ t(place.row.base.name) }}</span>
          <b class="mt-0.5 w-full flex items-start justify-center rounded-t-md pt-1 text-[13px] tabular-nums" :class="place.step">{{ place.row.value }}</b>
        </component>
      </li>
    </ol>
  </StatsCard>
</template>
