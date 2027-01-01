<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { VF_MISSIONS } from '~/data/villageF'
import { zonesData } from '~/data/zones'

/** Les villages retombés : une reprise chacun, au menu du jour, avec sa boîte. */
const k = 'components.quest.Retake'
const { t } = useI18n()
const vf = useVillageFStore()

const rows = computed(() => VF_MISSIONS.filter(m => vf.fallen[m.id]).map(({ id, village }) => ({
  id,
  name: t(zonesData.find(z => z.id === village)!.name),
})))

/** Le QG s'ouvrira sur ce village-là. */
function aim(id: VfMissionId) {
  vf.focus = id
}
</script>

<template>
  <ul v-if="rows.length" data-test="quest-retake">
    <li v-for="row in rows" :key="row.id" class="flex items-center gap-2 border-t border-slate-200 py-1.5 dark:border-slate-700">
      <span class="i-mdi:flag flex-none text-lg text-red-600" aria-hidden="true" />
      <div class="min-w-0 flex-1">
        <div class="text-sm font-bold leading-tight">
          {{ t(`${k}.title`, { town: row.name }) }}
        </div>
        <div class="text-[11px] text-slate-500 dark:text-slate-400">
          {{ t(`${k}.reward`) }}
        </div>
      </div>
      <span class="flex-none" @click.capture="aim(row.id)">
        <QuestGoButton :target="{ kind: 'villageF' }" />
      </span>
    </li>
  </ul>
</template>
