<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { VF_MISSIONS } from '~/data/villageF'
import { occupations } from '~/data/villageOccupation'
import { zonesData } from '~/data/zones'

/**
 * La carte de guerre de la Résistance : les sept villages d'un coup d'œil, avec
 * leur état et ce qu'ils rapportent. Le joueur choisit par lequel continuer.
 */
defineProps<{ target: VfMissionId }>()
const emit = defineEmits<{ pick: [mission: VfMissionId] }>()
const open = defineModel<boolean>({ required: true })

const k = 'components.villageF.WarMap'
const { t } = useI18n()
const vf = useVillageFStore()

const rows = computed(() => VF_MISSIONS.map(({ id, village }) => {
  const occupation = occupations[village]!
  const stars = vf.free(id)
    ? vf.raid[id]!
    : 0
  const steps = vfMissionSteps(id)
  const done = steps.filter(s => s.done).length
  return {
    id,
    stars,
    chief: occupation.chief,
    reward: occupation.reward,
    name: t(zonesData.find(z => z.id === village)!.name),
    state: vf.free(id)
      ? 'freed'
      : vf.fallen[id]
        ? 'fallen'
        : done
          ? 'going'
          : 'held',
    progress: t(`${k}.steps`, { n: done, max: steps.length }),
  }
}))
</script>

<template>
  <UiModal v-model="open" :title="t(`${k}.title`)" size="md" guard-taps>
    <div class="flex flex-col gap-2" data-test="vf-war-body">
      <div class="flex items-center gap-2">
        <div class="flex flex-1 gap-1" aria-hidden="true">
          <i v-for="i in rows.length" :key="i" class="h-2 flex-1 rounded-full" :class="i <= vf.freedCount ? 'bg-green-600' : 'bg-red-600/40'" />
        </div>
        <b class="flex-none text-sm">{{ t(`${k}.freed`, { n: vf.freedCount, max: rows.length }) }}</b>
      </div>
      <ul class="flex flex-col gap-1.5">
        <li v-for="row in rows" :key="row.id">
          <button
            type="button"
            class="row"
            :class="[`row--${row.state}`, { 'row--on': row.id === target }]"
            :aria-current="row.id === target"
            :data-test="`vf-war-${row.id}`"
            @click="emit('pick', row.id)"
          >
            <span class="row__face">
              <span v-if="row.state === 'freed'" class="i-mdi:flag text-xl text-green-700" aria-hidden="true" />
              <CharacterImage v-else :id="row.chief.id" :icon="row.chief.icon" alt="" />
            </span>
            <span class="min-w-0 flex flex-1 flex-col">
              <b class="truncate text-sm">{{ row.name }}</b>
              <small class="text-xs leading-tight opacity-75">{{ t(`data.villageOccupation.reward.${row.reward}`) }}</small>
            </span>
            <span class="flex flex-none flex-col items-end text-xs font-bold">
              <span class="row__state">{{ t(`${k}.state.${row.state}`) }}</span>
              <span v-if="row.state === 'freed'" class="text-amber-600" :aria-label="t(`${k}.stars`, { n: row.stars })">{{ '★'.repeat(row.stars) }}{{ '☆'.repeat(3 - row.stars) }}</span>
              <span v-else class="opacity-60">{{ row.progress }}</span>
            </span>
          </button>
        </li>
      </ul>
    </div>
  </UiModal>
</template>

<style scoped>
.row {
  display: flex;
  width: 100%;
  min-height: 3.25rem;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.5rem;
  border: 2px solid rgb(185 28 28 / 0.5);
  border-radius: 0.625rem;
  text-align: left;
  cursor: pointer;
}
.row--going {
  border-color: #d97706;
}
.row--freed {
  border-color: #15803d;
}
.row--on {
  background: rgb(255 210 63 / 0.22);
}
.row__face {
  display: flex;
  flex: none;
  width: 2.5rem;
  height: 2.5rem;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 9999px;
  background: #fff7e6;
}
.row--fallen {
  border-style: dashed;
  border-color: #dc2626;
}
.row--fallen .row__state,
.row--held .row__state {
  color: #dc2626;
}
.row--going .row__state {
  color: #d97706;
}
.row--freed .row__state {
  color: #16a34a;
}
</style>
