<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { VF_BOTTLE_WINS, VF_MISSIONS } from '~/data/villageF'

/**
 * « Village F » : l'île de la Résistance Shlag. C'est un lieu à part entière
 * (aucun combat ne tourne derrière) : on s'y promène, et chaque lieu ouvre son jeu.
 */
const panel = useMainPanelStore()
const vf = useVillageFStore()
const travel = useZoneTravelStore()
const { t } = useI18n()

/** Village visé : le premier encore tenu. */
const target = ref<VfMissionId>(VF_MISSIONS.find(m => !vf.raid[m.id])?.id ?? VF_MISSIONS[0].id)
type View = { name: 'hub' | 'room' | 'signal' | 'landing' } | { name: 'radio' | 'raid' | 'douane' | 'tags', mission: VfMissionId }
// Avant le QG : capter le signal des résistants, puis débarquer (une seule fois).
const view = ref<View>({
  name: !vf.found
    ? 'signal'
    : !vf.arrived
        ? 'landing'
        : 'hub',
})
const layout = useLayoutStore()
function seeMap() {
  panel.reset()
  layout.openMap()
}
const back = () => (view.value = { name: 'hub' })
useBackLayer(back, () => !['hub', 'signal', 'landing'].includes(view.value.name))
useBackLayer(() => panel.reset(), () => view.value.name === 'hub')

/** Au-dessus du village, « Quitter » reprend la barque ; dans un jeu, il y ramène. */
const top = computed(() => ['hub', 'signal', 'landing'].includes(view.value.name))
const title = computed(() => {
  if (view.value.name === 'room')
    return t('components.room.View.title')
  if (view.value.name === 'signal')
    return t('components.panel.VillageF.radio')
  return t(`components.panel.VillageF.${top.value ? 'title' : view.value.name}`)
})

function exit() {
  if (top.value)
    panel.reset()
  else
    back()
}
</script>

<template>
  <LayoutTitledPanel
    :title="title"
    :exit-text="t(top ? 'components.panel.VillageF.leave' : 'components.panel.VillageF.back')"
    :exit-label="t(top ? 'components.panel.VillageF.leave' : 'components.panel.VillageF.back')"
    :show-footer="false"
    @exit="exit"
  >
    <!-- En mer : rien ne commence avant d'avoir accosté. -->
    <div v-if="travel.active" class="flex-1" />
    <RoomView v-else-if="view.name === 'room'" />
    <template v-else-if="view.name === 'signal'">
      <VillageFRadio v-if="vf.bottle >= VF_BOTTLE_WINS" mission="signal" @back="seeMap" />
      <p v-else class="m-auto max-w-sm text-center">
        {{ t('components.panel.VillageF.silence') }}
      </p>
    </template>
    <VillageFLanding v-else-if="view.name === 'landing'" @done="vf.landed = true; back()" />
    <VillageFRadio v-else-if="view.name === 'radio'" :mission="view.mission" @back="back" />
    <VillageFDouane v-else-if="view.name === 'douane'" :mission="view.mission" @back="back" />
    <VillageFTags v-else-if="view.name === 'tags'" :mission="view.mission" />
    <VillageFRaid v-else-if="view.name === 'raid'" :mission="view.mission" @back="back" />
    <VillageFIsland v-else v-model:target="target" @open="view = $event" />
  </LayoutTitledPanel>
</template>
