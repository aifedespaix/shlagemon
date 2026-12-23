<script setup lang="ts">
import { zonesData } from '~/data/zones'
import { formatPlaytime } from '~/utils/dexStats'

/** Temps, espèces et victoires de chaque zone déjà fréquentée. */
const { t } = useI18n()
const stats = useStatsStore()
const dex = useShlagedexStore()
const progress = useZoneProgressStore()
const { fmt } = useNumberFormat()
const k = 'components.stats.Zones'

const SHORT = 6
const all = ref(false)

const rows = computed(() => zonesData.flatMap((zone) => {
  const species = zone.shlagemons ?? []
  const caught = species.filter(s => dex.capturedBaseIds.has(s.id)).length
  const sec = stats.zoneSec[zone.id] ?? 0
  const wins = progress.wins[zone.id] ?? 0
  // Une zone jamais fréquentée reste une surprise.
  if (!sec && !wins)
    return []
  return [
    {
      id: zone.id,
      name: t(zone.name),
      sec,
      wins,
      caught,
      total: species.length,
    },
  ]
}).sort((a, b) => b.sec - a.sec || b.wins - a.wins))

const max = computed(() => Math.max(1, ...rows.value.map(r => r.sec)))
</script>

<template>
  <StatsCard :title="t(`${k}.title`)" :note="t(`${k}.note`)">
    <p v-if="!rows.length" class="text-xs opacity-60">
      {{ t('components.stats.Modal.empty') }}
    </p>
    <ul v-else class="grid gap-x-4 gap-y-2 text-xs md:grid-cols-2">
      <li v-for="row in all ? rows : rows.slice(0, SHORT)" :key="row.id">
        <div class="flex justify-between gap-2">
          <span class="min-w-0 truncate font-bold">{{ row.name }}</span>
          <b class="whitespace-nowrap tabular-nums">{{ formatPlaytime(row.sec) }}</b>
        </div>
        <div class="my-0.5 h-1.5 overflow-hidden rounded bg-gray-500/20">
          <span class="block h-full rounded-r bg-brand-500" :style="{ width: `${(row.sec / max) * 100}%` }" />
        </div>
        <div class="opacity-60">
          <template v-if="row.total">
            {{ t(`${k}.species`, { n: row.caught, total: row.total }) }} ·
          </template>
          {{ t(`${k}.wins`, { n: fmt(row.wins) }) }}
        </div>
      </li>
    </ul>
    <UiButton v-if="rows.length > SHORT" size="sm" class="mt-2" @click="all = !all">
      {{ t(all ? `${k}.less` : `${k}.more`, { n: rows.length }) }}
    </UiButton>
  </StatsCard>
</template>
