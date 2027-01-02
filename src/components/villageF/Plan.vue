<script setup lang="ts">
import type { VfStep } from '~/composables/vfMissionSteps'
import type { VfMissionId } from '~/data/villageF'
import { VF_MISSIONS, vfWildZone } from '~/data/villageF'
import { occupations } from '~/data/villageOccupation'
import { zonesData } from '~/data/zones'
import { vfPlanState } from './planState'
import './plan-sheets.css'

/**
 * Le plan d'un village : son croquis, ce qu'on y fera, et les actions qu'on
 * lance d'ici. Chaque action ramène sur ce plan.
 */
const props = defineProps<{ mission: VfMissionId }>()
const emit = defineEmits<{ open: [view: { name: 'radio' | 'raid' | 'douane' | 'tags', mission: VfMissionId }] }>()

const k = 'components.villageF.Plan'
const { t } = useI18n()
const vf = useVillageFStore()
const quests = useQuests()
const audio = useAudioStore()

const village = computed(() => VF_MISSIONS.find(m => m.id === props.mission)!.village)
const town = computed(() => t(zonesData.find(z => z.id === village.value)!.name))
const zone = computed(() => vfWildZone(props.mission, zonesData))
const zoneName = computed(() => t(zonesData.find(z => z.id === zone.value)!.name))
const occupation = computed(() => occupations[village.value]!)
const state = computed(() => vfPlanState(props.mission))

type ActionId = 'radio' | 'ground' | 'wall' | 'douane' | 'raid'
const ICONS: Record<ActionId, string> = {
  radio: 'i-mdi:radio-tower',
  ground: 'i-mdi:sword-cross',
  wall: 'i-mdi:spray',
  douane: 'i-mdi:passport',
  raid: 'i-mdi:rowing',
}

const actions = computed(() => {
  const id = props.mission
  const steps = vfMissionSteps(id)
  const need = (step: VfStep['id']) => steps.find(s => s.id === step)
  const heard = !!vf.radio[id]
  const free = vf.free(id)
  const ground = steps.filter(s => s.id === 'wins' || s.id === 'captures')
  const raidOpen = free || vf.ready(id)
  const list: { id: ActionId, done: boolean, optional: boolean, locked: boolean, text: string }[] = [
    {
      id: 'radio',
      done: free || heard,
      optional: !need('radio') && !heard,
      locked: false,
      text: t(`${k}.action.radio`),
    },
  ]
  if (ground.length) {
    list.push({
      id: 'ground',
      done: ground.every(s => s.done),
      optional: false,
      locked: false,
      text: `${zoneName.value} : ${ground.map(s => t(`${k}.count.${s.id}`, { n: s.n, max: s.max })).join(', ')}`,
    })
  }
  for (const [action, step] of [
    ['wall', 'tags'],
    ['douane', 'customs'],
  ] as const) {
    const required = need(step)
    list.push({
      id: action,
      done: !!required?.done,
      optional: !required,
      locked: !heard,
      text: required && action === 'wall'
        ? t(`${k}.action.wallCount`, { n: required.n, max: required.max })
        : t(`${k}.action.${action}`),
    })
  }
  list.push({
    id: 'raid',
    done: free,
    optional: false,
    locked: !raidOpen,
    text: t(`${k}.action.raid`),
  })
  return list
})
/** La première action obligatoire qui reste. */
const next = computed(() => actions.value.find(a => !a.done && !a.optional)?.id)

const refused = ref<ActionId>()
const { start: forget, stop: keep } = useTimeoutFn(() => (refused.value = undefined), 3000, { immediate: false })

function launch(action: { id: ActionId, locked: boolean }) {
  if (action.locked) {
    keep()
    refused.value = action.id
    audio.playSynthSfx('vfDeny')
    forget()
    return
  }
  audio.playSynthSfx('vfTap')
  if (action.id === 'ground') {
    quests.go({ kind: 'zone', zone: zone.value })
    return
  }
  emit('open', {
    name: action.id === 'wall'
      ? 'tags'
      : action.id,
    mission: props.mission,
  })
}
</script>

<template>
  <div class="sheet plan" :class="`sheet--${mission}`" data-test="vf-plan">
    <div class="plan__page">
      <div class="plan__head">
        <header class="flex items-center gap-2">
          <h2 class="m-0 min-w-0 flex-1 text-base font-black leading-tight">
            {{ t(`${k}.codename.${mission}`) }}
          </h2>
          <span class="stamp" :class="`stamp--${state}`">{{ t(`components.villageF.Plans.state.${state}`) }}</span>
        </header>
        <div class="plan__art">
          <VillageFPlanArt :mission="mission" />
          <span v-if="state !== 'freed'" class="plan__chief">
            <CharacterImage :id="occupation.chief.id" :icon="occupation.chief.icon" alt="" />
          </span>
        </div>
        <p class="plan__note">
          {{ state === 'fallen' ? t(`${k}.fallen`) : state === 'freed' ? t(`${k}.freed`, { town }) : t(`${k}.note.${mission}`) }}
        </p>
      </div>

      <div class="plan__todo">
        <ul class="actions">
          <li v-for="a in actions" :key="a.id" :class="{ actions__half: a.id === 'wall' || a.id === 'douane' }">
            <button
              type="button"
              class="action"
              :class="{ 'action--next': a.id === next, 'action--locked': a.locked }"
              :aria-disabled="a.locked"
              :data-test="`vf-plan-go-${a.id}`"
              @click="launch(a)"
            >
              <span class="text-lg" :class="a.locked ? 'i-mdi:lock' : ICONS[a.id]" aria-hidden="true" />
              <span class="min-w-0 flex-1">
                {{ refused === a.id ? t(`${k}.locked.${a.id === 'raid' ? 'raid' : 'radio'}`) : a.text }}
                <small v-if="a.optional && refused !== a.id" class="block font-normal opacity-70">{{ t(`${k}.optional`) }}</small>
              </span>
              <span v-if="a.done" class="i-mdi:check-bold text-lg text-green-700" aria-hidden="true" />
              <span v-else-if="!a.locked && a.id !== 'wall' && a.id !== 'douane'" class="i-mdi:chevron-right text-lg" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <p class="plan__reward">
          <span class="i-mdi:gift flex-none text-base" aria-hidden="true" />
          {{ t(`data.villageOccupation.reward.${occupation.reward}`) }}
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.plan {
  container: plan / size;
  min-height: 0;
  flex: 1;
  width: 100%;
  overflow-y: auto;
  border-radius: 0.875rem;
}
.plan__page {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-height: 100%;
  max-width: 60rem;
  margin: 0 auto;
  padding: 0.625rem;
}
.plan__head {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.375rem;
  min-height: 0;
}
.plan__art {
  position: relative;
  min-height: 4.5rem;
  flex: 1 1 4.5rem;
}
.plan__art > :first-child {
  position: absolute;
  inset: 0;
}
/* La photo du chef, agrafée au plan. */
.plan__chief {
  position: absolute;
  top: 0;
  right: 0;
  width: 3.25rem;
  height: 3.5rem;
  overflow: hidden;
  border: 3px solid #fff;
  border-bottom-width: 7px;
  background: #ffd23f;
  box-shadow: 0 0 0 2px #15131c;
  rotate: 5deg;
}
.plan__note {
  margin: 0;
  font-size: 0.875rem;
  font-style: italic;
  font-weight: 600;
  line-height: 1.3;
}
/* Le mur et la douane tiennent côte à côte : tout le plan reste à l'écran. */
.actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.actions li {
  grid-column: 1 / -1;
}
.actions .actions__half {
  grid-column: auto;
}
.actions__half .action {
  height: 100%;
  gap: 0.25rem;
  padding: 0.25rem 0.375rem;
}
.action {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 2.75rem;
  padding: 0.25rem 0.625rem;
  border: 2.5px solid #15131c;
  border-radius: 0.5rem;
  background: #fbf9f4;
  color: #15131c;
  font-size: 0.8125rem;
  font-weight: 800;
  line-height: 1.2;
  text-align: left;
  cursor: pointer;
}
.action:active {
  transform: scale(0.98);
}
.action--next {
  background: #ffd23f;
}
.action--locked {
  background: #d9d4cc;
  color: #4b4756;
}
.action--locked small {
  opacity: 1;
}
:global(html.dark .action) {
  background: #201d29;
  color: #f4f1ea;
}
:global(html.dark .action--next) {
  background: #ffd23f;
  color: #15131c;
}
:global(html.dark .action--locked) {
  background: #3a3744;
  color: #bdb8c6;
}
.plan__reward {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  margin: 0.375rem 0 0;
  font-size: 0.8125rem;
  font-weight: 800;
  line-height: 1.2;
}
/* Large : le croquis à gauche, les actions à droite. */
@container plan (min-width: 34rem) {
  .plan__page {
    flex-direction: row;
    height: 100%;
    min-height: 0;
  }
  .plan__head,
  .plan__todo {
    flex: 1;
    min-width: 0;
  }
  .plan__todo {
    align-self: center;
  }
}
</style>
