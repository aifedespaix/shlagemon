<script setup lang="ts">
import type { MultiExpGoal } from '~/utils/multiExpPlan'
import { ANOMALY_MAX_LEVEL, BASE_MAX_LEVEL } from '~/constants/progression'
import { getArena } from '~/data/arenas'
import { MULTI_EXP_MAX_LEVEL_GAP } from '~/utils/fatigue'

/**
 * « Remplir mon équipe » : une carte par objectif, avec l'équipe qu'elle
 * donnerait ; un tap l'applique. Les deux options sont au-dessus : toucher une carte ferme le panneau.
 */
const { t } = useI18n()
const dex = useShlagedexStore()
const store = useMultiExpStore()
const auto = useMultiExpAutoStore()
const mode = useMultiExpModalStore()
const principalChange = usePrincipalChangeStore()
const anomaly = useAnomalyStore()

const goals: { id: MultiExpGoal, icon: string }[] = [
  { id: 'evo', icon: 'i-mdi:dna' },
  { id: 'low', icon: 'i-mdi:sprout' },
  { id: 'high', icon: 'i-mdi:flag-checkered' },
]
/** « Garder mon principal » à l'envers : c'est ainsi que le joueur le pense. */
const autoPrincipal = computed({
  get: () => !auto.keepPrincipal,
  set: (on: boolean) => auto.keepPrincipal = !on,
})
const levelCap = computed(() => anomaly.active ? ANOMALY_MAX_LEVEL : BASE_MAX_LEVEL)

const cards = computed(() => goals.map(({ id, icon }) => {
  const plan = auto.preview(id)
  const lead = plan.principal
  return {
    id,
    icon,
    team: plan.team,
    free: Math.max(0, store.slots - plan.team.length),
    principal: lead,
    lead: lead && lead.id !== dex.activeShlagemon?.id
      ? lead
      : null,
    current: auto.applied && auto.goal === id,
  }
}))

function apply(card: typeof cards.value[number]) {
  if (!card.team.length)
    return
  const before = [...store.memberIds]
  auto.goal = card.id
  auto.applied = true
  // Choisir une équipe, c'est vouloir s'en servir.
  store.setPaused(false)
  if (card.principal)
    principalChange.requestAfterFight(card.principal)
  store.setTeam(card.team.map(m => m.id))
  mode.change = {
    before,
    text: t('components.multiExp.Settings.applied'),
  }
  mode.closeSheet()
}

const next = computed(() => store.objectives.find(o => !o.done))
const showPlaces = ref(false)
const pool = computed(() => store.poolPercent)

function objectiveLabel(objective: typeof store.objectives[number]) {
  const arena = objective.arenaId
    ? getArena(objective.arenaId)
    : undefined
  return t(`components.multiExp.Modal.objectives.${objective.kind}`, {
    n: objective.target,
    name: arena
      ? t(arena.badge.name)
      : '',
  })
}
</script>

<template>
  <div class="flex flex-col gap-2 text-sm">
    <div class="options">
      <label class="switch">
        <span class="flex-1">
          {{ t('components.multiExp.Settings.autoReplace') }}
          <small>{{ t('components.multiExp.Settings.autoReplaceHint') }}</small>
        </span>
        <input v-model="auto.autoReplace" type="checkbox" role="switch">
      </label>
      <label class="switch">
        <span class="flex-1">
          {{ t('components.multiExp.Settings.autoPrincipal') }}
          <small>{{ t('components.multiExp.Settings.autoPrincipalHint') }}</small>
        </span>
        <input v-model="autoPrincipal" type="checkbox" role="switch">
      </label>
    </div>

    <h3 class="pt-1 text-xs font-bold uppercase opacity-60">
      {{ t('components.multiExp.Settings.pick') }}
    </h3>
    <button
      v-for="card in cards"
      :key="card.id"
      type="button"
      class="goal"
      :class="{ 'is-current': card.current }"
      :disabled="!card.team.length"
      :aria-pressed="card.current"
      @click="apply(card)"
    >
      <span class="flex items-center gap-2">
        <span :class="card.icon" class="shrink-0 text-2xl" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <strong class="block text-base leading-tight">{{ t(`components.multiExp.Settings.goal.${card.id}`) }}</strong>
          <span class="block text-xs opacity-70">{{ t(`components.multiExp.Settings.hint.${card.id}`, { max: levelCap }) }}</span>
        </span>
        <span v-if="card.current" class="badge">{{ t('components.multiExp.Settings.current') }}</span>
      </span>
      <span v-if="card.team.length" class="flex gap-0.5">
        <span v-for="mon in card.team" :key="mon.id" class="mon">
          <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="h-8 w-full object-contain" />
          {{ mon.lvl }}
        </span>
        <span v-for="n in card.free" :key="`free-${n}`" class="mon is-free" aria-hidden="true" />
      </span>
      <span v-else class="text-xs">{{ t('components.multiExp.Settings.empty') }}</span>
      <span v-if="card.lead && card.team.length" class="text-xs text-amber-700 dark:text-amber-300">
        {{ t('components.multiExp.Settings.principalChange', { name: t(card.lead.base.name), lvl: card.lead.lvl, now: dex.activeShlagemon?.lvl }) }}
      </span>
    </button>

    <button type="button" class="places" :aria-expanded="showPlaces" @click="showPlaces = !showPlaces">
      <span class="min-w-0 flex flex-1 flex-col gap-1">
        <span>
          <strong>{{ t('components.multiExp.Settings.places', { n: store.slots, max: store.maxSlots }) }}</strong>
          <template v-if="next">
            · {{ objectiveLabel(next) }} ({{ next.current }} / {{ next.target }})
          </template>
        </span>
        <UiProgressBar v-if="next" :value="next.current" :max="next.target" />
      </span>
      <span :class="showPlaces ? 'i-carbon:chevron-up' : 'i-carbon:chevron-down'" class="shrink-0" aria-hidden="true" />
    </button>

    <div v-if="showPlaces" class="flex flex-col gap-2">
      <ul class="flex flex-col gap-1.5">
        <li v-for="objective in store.objectives" :key="objective.id" class="flex items-center gap-2">
          <span :class="objective.done ? 'i-carbon:checkmark-filled text-green-600 dark:text-green-400' : 'i-carbon:circle-dash opacity-60'" class="shrink-0" role="img" :aria-label="t(`components.multiExp.Modal.${objective.done ? 'done' : 'todo'}`)" />
          <span class="min-w-0 flex-1">{{ objectiveLabel(objective) }}</span>
          <span class="shrink-0 tabular-nums opacity-75">{{ objective.current }} / {{ objective.target }}</span>
        </li>
      </ul>
      <p class="text-xs opacity-75">
        {{ t('components.multiExp.Settings.rules', { pool, full: Math.ceil(pool / 50), gap: MULTI_EXP_MAX_LEVEL_GAP }) }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.goal {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  gap: 0.375rem;
  border: 2px solid rgb(148 163 184 / 0.4);
  border-radius: 0.875rem;
  padding: 0.625rem;
  text-align: left;
}
.goal.is-current {
  border-color: rgb(219 39 119);
  background: rgb(219 39 119 / 0.08);
}
.goal:active:not(:disabled) {
  transform: scale(0.98);
}
.goal:disabled {
  opacity: 0.5;
}
.goal:focus-visible,
.places:focus-visible,
.switch input:focus-visible {
  outline: 2px solid rgb(14 165 233);
  outline-offset: 2px;
}
.badge {
  flex-shrink: 0;
  border-radius: 999px;
  background: rgb(219 39 119);
  padding: 0.1rem 0.5rem;
  color: #fff;
  font-size: 0.7rem;
  font-weight: 800;
}
.mon {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  max-width: 2.25rem;
  flex: 1;
  text-align: center;
  font-size: 0.65rem;
  font-weight: 800;
}
.mon.is-free {
  height: 2rem;
  border: 1px dashed rgb(148 163 184 / 0.6);
  border-radius: 0.5rem;
}
.options {
  display: flex;
  flex-direction: column;
  border: 1px solid rgb(148 163 184 / 0.35);
  border-radius: 0.875rem;
  background: rgb(148 163 184 / 0.08);
  padding: 0.125rem 0.625rem;
}
.options .switch + .switch {
  border-top: 1px solid rgb(148 163 184 / 0.25);
}
.switch {
  display: flex;
  min-height: 3rem;
  align-items: center;
  gap: 0.625rem;
  cursor: pointer;
}
.switch small {
  display: block;
  font-size: 0.75rem;
  opacity: 0.7;
}
.switch input {
  position: relative;
  width: 2.75rem;
  height: 1.6rem;
  flex-shrink: 0;
  appearance: none;
  border-radius: 999px;
  background: rgb(148 163 184 / 0.6);
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.switch input::after {
  content: '';
  position: absolute;
  top: 0.2rem;
  left: 0.2rem;
  width: 1.2rem;
  height: 1.2rem;
  border-radius: 999px;
  background: #fff;
  transition: transform 0.15s ease;
}
.switch input:checked {
  background: rgb(219 39 119);
}
.switch input:checked::after {
  transform: translateX(1.15rem);
}
.places {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  border-top: 1px solid rgb(148 163 184 / 0.35);
  padding-top: 0.625rem;
  text-align: left;
}
:global(html.reduce-motion .switch input),
:global(html.reduce-motion .switch input::after) {
  transition: none;
}
</style>
