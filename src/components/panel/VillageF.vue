<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import type { VfPlace } from '~/utils/villageF/ambience'
import { SCORE_FOLLOWS_SETTINGS } from '~/composables/useAnomalyScore'
import { getCharacterTrack } from '~/data/music'
import { VF_BOTTLE_WINS, VF_MISSIONS, VF_POSITION } from '~/data/villageF'
import { zonesData } from '~/data/zones'
import { isMotionReduced } from '~/utils/motion'

/**
 * « Village F » : l'île de la Résistance Shlag. C'est un lieu à part entière
 * (aucun combat ne tourne derrière) : on s'y promène, et chaque lieu ouvre son jeu.
 */
const panel = useMainPanelStore()
const vf = useVillageFStore()
const travel = useZoneTravelStore()
const layout = useLayoutStore()
const dialog = useDialogStore()
const audio = useAudioStore()
const ui = useUIStore()
const accessibility = useAccessibilityStore()
const waves = useVillageFWaves()
const { t } = useI18n()

/** Village visé : le premier encore tenu. */
const target = ref<VfMissionId>(vf.focus ?? VF_MISSIONS.find(m => !vf.free(m.id))?.id ?? VF_MISSIONS[0].id)
type View = { name: 'hub' | 'room' | 'signal' | 'landing' | 'plans' | 'training' | 'camp' }
  | { name: 'plan' | 'radio' | 'raid' | 'douane' | 'tags', mission: VfMissionId, practice?: boolean }
// Avant le QG : capter le signal des résistants, puis débarquer (une seule fois).
const view = ref<View>({
  name: !vf.found
    ? 'signal'
    : !vf.arrived
        ? 'landing'
        : 'hub',
})
// Venu pour un village précis (sa rue, la quête de reprise) : son plan s'ouvre.
watch(() => vf.focus, (focus) => {
  if (!focus)
    return
  target.value = focus
  vf.focus = undefined
  if (vf.arrived)
    view.value = { name: 'plan', mission: focus }
}, { immediate: true })
/** La carte s'ouvre là où l'on est, puis glisse jusqu'à l'île qu'on vient de capter. */
function seeMap() {
  panel.reset()
  if (!layout.openMap())
    return
  setTimeout(() => {
    const map = travel.api?.map
    if (!layout.mapOpen || travel.active || !map?.getSize().x)
      return
    map.panTo([...VF_POSITION], isMotionReduced()
      ? { animate: false }
      : { duration: 1.1, easeLinearity: 0.3 })
  }, 500)
}
/** Le plan ou l'entraînement d'où l'on est parti : on y revient en sortant. */
let from: View | undefined
function open(next: View) {
  if (next.name === 'plan') {
    target.value = next.mission
    from = undefined
  }
  else if (view.value.name === 'plan' || view.value.name === 'training') {
    from = view.value
  }
  // Seul un jeu lancé de l'entraînement ne compte pas.
  if (next.name === 'radio' || next.name === 'raid' || next.name === 'douane' || next.name === 'tags')
    vf.practice = !!next.practice
  view.value = next
}
function back() {
  const name = view.value.name
  view.value = name === 'plan'
    ? { name: 'plans' }
    : from ?? { name: 'hub' }
  from = undefined
}

/** Un autre écran est devant : les jeux et l'ambiance attendent. */
const visibility = useDocumentVisibility()
const paused = computed(() => dialog.isDialogVisible
  || layout.mapOpen
  || layout.sheetOpen
  || !!layout.expanded
  || visibility.value === 'hidden')
provide('vf-paused', paused)
// L'arrivée est une scène du village : elle suit les réglages de son du joueur.
provide(SCORE_FOLLOWS_SETTINGS, true)

const AMBIENCE: Record<View['name'], VfPlace> = {
  hub: 'isle',
  plans: 'room',
  plan: 'room',
  training: 'isle',
  camp: 'isle',
  signal: 'isle',
  landing: 'sea',
  radio: 'radio',
  douane: 'douane',
  tags: 'wall',
  room: 'room',
  raid: 'raid',
}
watch([
  () => view.value.name,
  paused,
  () => travel.active,
], ([name, hold, sailing]) => {
  // Pendant la traversée, c'est le voyage qui fait entendre la mer.
  if (!sailing)
    audio.setVfAmbience(hold ? null : AMBIENCE[name])
}, { immediate: true })

/** Le thème d'aife accompagne la chambre, même après un dialogue. */
watch(() => view.value.name, name => (ui.placeMusic = name === 'room'
  ? getCharacterTrack('aife') ?? null
  : null))
onBeforeUnmount(() => {
  ui.placeMusic = null
  vf.practice = false
  if (!travel.crossing)
    audio.setVfAmbience(null)
})

// Entrer dans un lieu et en sortir s'entend, comme dans les autres villages.
watch(() => view.value.name, (name, old) => {
  if ((name === 'hub' && old !== 'landing') || (name === 'plans' && old === 'plan'))
    audio.playSynthSfx('vfPlaceOut')
  else if (old === 'hub' || old === 'plans' || old === 'plan' || old === 'training')
    audio.playSynthSfx('vfPlaceIn')
})

/** Au-dessus du village, on reprend la barque ; dans un lieu, on revient au village. */
const top = computed(() => ['hub', 'signal', 'landing'].includes(view.value.name))
const title = computed(() => {
  if (view.value.name === 'room')
    return t('components.room.View.title')
  if (view.value.name === 'signal')
    return t('components.panel.VillageF.radio')
  if (view.value.name === 'plan') {
    const { mission } = view.value
    return t(zonesData.find(z => z.id === VF_MISSIONS.find(m => m.id === mission)!.village)!.name)
  }
  return t(`components.panel.VillageF.${top.value ? 'title' : view.value.name}`)
})
/** Avant l'île, on n'est encore que sur la plage d'en face. */
const exitText = computed(() => t(`components.panel.VillageF.${view.value.name === 'signal'
  ? 'quit'
  : 'leave'}`))

/** On s'éloigne à la rame : deux coups, une vague, et le jeu est de retour. */
function leave() {
  if (waves.phase.value === 'cover')
    return
  // Depuis l'île, on rentre comme on sort d'un village : sur sa zone, ici par la mer.
  if (vf.arrived && accessibility.zoneTravelMode !== 'off' && layout.canOpenMap) {
    audio.setVfAmbience(null)
    panel.leaveVillageF()
    return
  }
  audio.playSynthSfx('boatStroke')
  setTimeout(() => audio.playSynthSfx('boatStroke'), 300)
  waves.cross(() => {
    // Entre-temps, le joueur a pu partir ailleurs.
    if (panel.current !== 'villageF')
      return
    if (vf.arrived)
      panel.leaveVillageF()
    else
      panel.reset()
  })
}
function exit() {
  if (top.value)
    leave()
  else
    back()
}
useBackLayer(exit, () => view.value.name !== 'landing')

/** On zoome sur le lieu touché, et on en ressort par le même endroit. */
const origin = ref('50% 50%')
function aim(event: PointerEvent) {
  if (view.value.name !== 'hub')
    return
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  origin.value = `${event.clientX - box.left}px ${event.clientY - box.top}px`
}
</script>

<template>
  <LayoutTitledPanel
    :title="title"
    :village="!top"
    :exit-text="exitText"
    :exit-label="exitText"
    :show-footer="false"
    steady
    @exit="exit"
  >
    <!-- En mer : rien ne commence avant d'avoir accosté. -->
    <div v-if="travel.active" class="flex-1" />
    <!-- On plonge dans chaque lieu, et le village revient en sortant. -->
    <div v-else class="min-h-0 w-full flex flex-1 flex-col" :style="{ '--vf-origin': origin }" @pointerdown.capture="aim">
      <Transition :name="view.name === 'hub' ? 'vf-out' : 'vf-in'" mode="out-in">
        <div :key="view.name === 'plan' ? `plan-${view.mission}` : view.name" class="min-h-0 w-full flex flex-1 flex-col gap-2 overflow-hidden">
          <RoomView v-if="view.name === 'room'" />
          <template v-else-if="view.name === 'signal'">
            <VillageFRadio v-if="vf.bottle >= VF_BOTTLE_WINS" mission="signal" @back="vf.signal ? seeMap() : leave()" />
            <div v-else class="relative flex flex-1 items-center justify-center overflow-hidden rounded-xl">
              <VillageFBeach />
              <p class="relative m-4 max-w-sm self-start rounded-xl bg-white px-4 py-3 text-center text-gray-900 font-semibold dark:bg-gray-900 dark:text-white">
                {{ t('components.panel.VillageF.silence') }}
              </p>
            </div>
          </template>
          <VillageFLanding v-else-if="view.name === 'landing'" @done="vf.landed = true; back()" />
          <VillageFPlans v-else-if="view.name === 'plans'" :target="target" @pick="open({ name: 'plan', mission: $event })" />
          <VillageFPlan v-else-if="view.name === 'plan'" :mission="view.mission" @open="open" />
          <VillageFTraining v-else-if="view.name === 'training'" @open="open" />
          <VillageFCamp v-else-if="view.name === 'camp'" />
          <VillageFRadio v-else-if="view.name === 'radio'" :mission="view.mission" @back="back" />
          <VillageFDouane v-else-if="view.name === 'douane'" :mission="view.mission" @back="back" />
          <VillageFTags v-else-if="view.name === 'tags'" :mission="view.mission" />
          <VillageFRaid v-else-if="view.name === 'raid'" :mission="view.mission" @back="back" />
          <VillageFIsland v-else v-model:target="target" @open="open" @leave="leave" />
        </div>
      </Transition>
    </div>
  </LayoutTitledPanel>
</template>

<style scoped>
.vf-in-enter-active,
.vf-out-enter-active {
  transform-origin: var(--vf-origin);
  transition:
    transform 0.25s cubic-bezier(0.16, 0.84, 0.3, 1),
    opacity 0.18s ease-out;
}
.vf-in-leave-active,
.vf-out-leave-active {
  transform-origin: var(--vf-origin);
  transition:
    transform 0.12s cubic-bezier(0.5, 0, 0.9, 0.5),
    opacity 0.12s ease-in;
}
/* Entrer : le village grossit vers nous, le lieu s'ouvre. */
.vf-in-leave-to,
.vf-out-enter-from {
  opacity: 0;
  transform: scale(1.3);
}
.vf-in-enter-from,
.vf-out-leave-to {
  opacity: 0;
  transform: scale(0.8);
}
:global(html.reduce-motion .vf-in-enter-active),
:global(html.reduce-motion .vf-in-leave-active),
:global(html.reduce-motion .vf-out-enter-active),
:global(html.reduce-motion .vf-out-leave-active) {
  transform: none !important;
  transition: opacity 0.12s linear !important;
}
</style>
