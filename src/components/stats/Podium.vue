<script setup lang="ts">
import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'

export interface PodiumRow {
  key: string
  base: BaseShlagemon
  /** Présent : toucher la ligne ouvre sa fiche. */
  mon?: DexShlagemon
  value: string
}

defineProps<{ title: string, rows: PodiumRow[] }>()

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
    <ol v-else class="divide-y divide-gray-200 dark:divide-gray-800">
      <li v-for="(row, i) in rows" :key="row.key">
        <component
          :is="row.mon ? 'button' : 'div'"
          :type="row.mon ? 'button' : undefined"
          class="w-full flex items-center gap-2 py-1 text-left text-[13px]"
          :class="row.mon ? 'rounded hover:bg-gray-100 dark:hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400' : ''"
          @click="row.mon && open(row.mon)"
        >
          <span class="w-4 font-extrabold" :class="i === 0 ? 'text-amber-600 dark:text-amber-400' : 'opacity-50'">{{ i + 1 }}</span>
          <span class="block shrink-0" :class="i === 0 ? 'h-11 w-11' : 'h-8 w-8'">
            <ShlagemonImage :id="row.base.id" :alt="t(row.base.name)" :shiny="row.mon?.isShiny" class="object-contain" />
          </span>
          <span class="min-w-0 flex-1 truncate">{{ t(row.base.name) }}</span>
          <b class="tabular-nums">{{ row.value }}</b>
        </component>
      </li>
    </ol>
  </StatsCard>
</template>
