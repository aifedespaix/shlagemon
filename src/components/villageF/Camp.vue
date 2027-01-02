<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { VF_MISSIONS } from '~/data/villageF'
import { occupations } from '~/data/villageOccupation'
import { zonesData } from '~/data/zones'

/**
 * Le campement : le panneau des villages sortis du fascisme et les gens qu'on
 * en a ramenés. Aucun facho ici, et une tente se vide si son village retombe.
 */
const k = 'components.villageF.Camp'
const { t } = useI18n()
const vf = useVillageFStore()
const audio = useAudioStore()

const tents = computed(() => VF_MISSIONS.map(({ id, village }) => ({
  id,
  name: t(zonesData.find(z => z.id === village)!.name),
  reward: occupations[village]!.reward,
  state: vf.free(id)
    ? 'home' as const
    : vf.fallen[id]
      ? 'gone' as const
      : 'empty' as const,
})))

const picked = ref<VfMissionId>()
const speaking = computed(() => tents.value.find(s => s.id === picked.value))
function visit(id: VfMissionId) {
  audio.playSynthSfx('vfTap')
  picked.value = id
}
</script>

<template>
  <div class="camp" data-test="vf-camp">
    <ul class="camp__tents">
      <li class="board">
        <b class="text-2xl leading-none">{{ vf.freedCount }}/{{ tents.length }}</b>
        <span class="text-xs font-bold leading-tight">{{ t(`${k}.freed`) }}</span>
      </li>
      <li v-for="s in tents" :key="s.id" class="min-h-0">
        <button
          type="button"
          class="tent"
          :class="[`tent--${s.state}`, { 'tent--on': s.id === picked }]"
          :data-test="`vf-tent-${s.id}`"
          @click="visit(s.id)"
        >
          <span class="tent__art"><VillageFCampArt :mission="s.id" :home="s.state === 'home'" /></span>
          <b class="tent__name">{{ s.name }}</b>
          <span class="tent__state">{{ t(`${k}.state.${s.state}`) }}</span>
        </button>
      </li>
    </ul>
    <!-- La place est réservée : la parole ne pousse rien. -->
    <p class="camp__say" aria-live="polite">
      <template v-if="speaking?.state === 'home'">
        <b>{{ t(`${k}.who.${speaking.id}`) }} :</b> {{ t(`${k}.thanks.${speaking.id}`) }}
        <small class="block font-bold">{{ t(`data.villageOccupation.reward.${speaking.reward}`) }}</small>
      </template>
      <template v-else-if="speaking">
        {{ t(`${k}.${speaking.state}`) }}
      </template>
      <template v-else>
        {{ t(`${k}.hint`) }}
      </template>
    </p>
  </div>
</template>

<style scoped>
.camp {
  container: camp / size;
  display: flex;
  min-height: 0;
  flex: 1;
  width: 100%;
  flex-direction: column;
  gap: 0.375rem;
  overflow-y: auto;
  padding: 0.5rem;
  border: 3px solid #15131c;
  border-radius: 0.875rem;
  background: #93c465;
  color: #15131c;
}
:global(html.dark .camp) {
  background: #2c4a32;
  color: #f4f1ea;
}
.camp__tents {
  display: grid;
  flex: 1;
  width: 100%;
  max-width: 60rem;
  max-height: 34rem;
  margin: auto;
  padding: 0;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: minmax(4.75rem, 1fr);
  gap: 0.375rem;
  list-style: none;
}
@container camp (min-width: 36rem) {
  .camp__tents {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
.board {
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
.tent {
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  align-items: center;
  padding: 0.125rem 0.25rem;
  border: 2.5px solid #15131c;
  border-radius: 0.5rem;
  background: #fbf9f4;
  color: #15131c;
  cursor: pointer;
}
.tent--empty,
.tent--gone {
  background: #d9d4cc;
}
.tent--gone {
  border-style: dashed;
  border-color: #c2102c;
}
:global(html.dark .tent) {
  background: #201d29;
  color: #f4f1ea;
}
:global(html.dark .tent--empty),
:global(html.dark .tent--gone) {
  background: #2f2c38;
  color: #bdb8c6;
}
.tent--on {
  outline: 3px solid #ffd23f;
  outline-offset: 1px;
}
.tent__art {
  position: relative;
  width: 100%;
  min-height: 0;
  flex: 1;
}
.tent__art > * {
  position: absolute;
  inset: 0;
}
.tent__name {
  max-width: 100%;
  overflow: hidden;
  font-size: 0.75rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tent__state {
  position: absolute;
  top: 0.125rem;
  right: 0.25rem;
  font-size: 0.5625rem;
  font-weight: 800;
  text-transform: uppercase;
}
.tent--home .tent__state {
  color: #15803d;
}
.tent--gone .tent__state {
  color: #c2102c;
}
:global(html.dark .tent--home .tent__state) {
  color: #4ade80;
}
:global(html.dark .tent--gone .tent__state) {
  color: #ff7a6b;
}
.camp__say {
  display: flex;
  height: 4.5rem;
  flex: none;
  flex-direction: column;
  justify-content: center;
  margin: 0;
  padding: 0.25rem 0.5rem;
  border: 2.5px solid #15131c;
  border-radius: 0.625rem;
  background: #fbf9f4;
  color: #15131c;
  font-size: 0.8125rem;
  line-height: 1.2;
  text-align: center;
}
:global(html.dark .camp__say) {
  background: #201d29;
  color: #f4f1ea;
}
</style>
