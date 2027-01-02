<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { VF_MISSIONS } from '~/data/villageF'
import { zonesData } from '~/data/zones'
import { vfPlanState } from './planState'
import './plan-sheets.css'

/**
 * Le QG : la table des plans de la Résistance. Les sept villages y sont
 * épinglés, chacun sur sa feuille ; on en touche un pour ouvrir son plan.
 */
const props = defineProps<{ target: VfMissionId }>()
const emit = defineEmits<{ pick: [mission: VfMissionId] }>()

const k = 'components.villageF.Plans'
const { t } = useI18n()
const vf = useVillageFStore()

const sheets = computed(() => VF_MISSIONS.map(({ id, village }) => ({
  id,
  name: t(zonesData.find(z => z.id === village)!.name),
  state: vfPlanState(id),
  stars: vf.raid[id] ?? 0,
})))
const targetId = computed(() => props.target)
</script>

<template>
  <div class="table" data-test="vf-plans">
    <ul class="board">
      <li class="tally">
        <b class="text-2xl leading-none">{{ vf.freedCount }}/{{ sheets.length }}</b>
        <span class="text-xs font-bold leading-tight">{{ t(`${k}.freed`) }}</span>
        <span class="text-[0.6875rem] leading-tight opacity-75">{{ t(`${k}.hint`) }}</span>
      </li>
      <li v-for="s in sheets" :key="s.id" class="min-h-0">
        <button
          type="button"
          class="sheet card"
          :class="[`sheet--${s.id}`, { 'card--on': s.id === targetId }]"
          :data-test="`vf-plan-${s.id}`"
          @click="emit('pick', s.id)"
        >
          <span class="card__pin" aria-hidden="true" />
          <span class="card__art"><VillageFPlanArt :mission="s.id" /></span>
          <b class="card__name">{{ s.name }}</b>
          <span class="card__stamp stamp" :class="`stamp--${s.state}`">
            {{ t(`${k}.state.${s.state}`) }}
            <template v-if="s.state === 'freed'">{{ '★'.repeat(s.stars) }}</template>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.table {
  container: plans / size;
  min-height: 0;
  flex: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  border: 3px solid #15131c;
  border-radius: 0.875rem;
  background: #a9784c;
  padding: 0.5rem;
}
:global(html.dark .table) {
  background: #3b2a1d;
}
.board {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: minmax(4.75rem, 1fr);
  gap: 0.5rem;
  flex: 1;
  width: 100%;
  max-width: 64rem;
  max-height: 34rem;
  margin: auto;
  padding: 0;
  list-style: none;
}
@container plans (min-width: 36rem) {
  .board {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.tally {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.125rem;
  padding: 0.25rem 0.5rem;
  border: 3px solid #15131c;
  border-radius: 0.5rem;
  background: #ffd23f;
  color: #15131c;
  text-align: center;
}
.card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 0.375rem 0.375rem 0.25rem;
  border-radius: 0.5rem;
  cursor: pointer;
  transition: transform 0.12s ease;
}
.card:active {
  transform: scale(0.96);
}
.card--on {
  outline: 3px solid #ffd23f;
  outline-offset: 1px;
}
.card__pin {
  position: absolute;
  top: -0.375rem;
  left: 50%;
  width: 0.75rem;
  height: 0.75rem;
  translate: -50%;
  border: 2px solid #15131c;
  border-radius: 999px;
  background: #e1122f;
}
/* Le croquis prend la place qui reste, sans jamais agrandir la feuille. */
.card__art {
  position: relative;
  min-height: 0;
  flex: 1;
}
.card__art > * {
  position: absolute;
  inset: 0;
}
.card__name {
  overflow: hidden;
  font-size: 0.75rem;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card__stamp {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
}
</style>
