<script setup lang="ts">
import type { MultiExpGoal } from '~/utils/multiExpPlan'
import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY, BASE_MAX_LEVEL, BASE_MAX_RARITY } from '~/constants/progression'
import { getArena } from '~/data/arenas'
import { MULTI_EXP_MAX_LEVEL_GAP } from '~/utils/fatigue'

/**
 * Réglages du Multi-EXP : remplissage automatique (avec aperçu), places à
 * débloquer, filtres du Shlagédex, règles et légende.
 */
const { t } = useI18n()
const dex = useShlagedexStore()
const store = useMultiExpStore()
const auto = useMultiExpAutoStore()
const mode = useMultiExpModalStore()
const principalChange = usePrincipalChangeStore()
const anomaly = useAnomalyStore()

const goals: MultiExpGoal[] = ['low', 'evo']
const chosen = ref<MultiExpGoal | null>(null)
const preview = computed(() => chosen.value
  ? auto.preview(chosen.value)
  : null)
const newPrincipal = computed(() => {
  const next = preview.value?.principal
  return next && next.id !== dex.activeShlagemon?.id
    ? next
    : null
})

function apply() {
  const plan = preview.value
  if (!plan?.team.length || !chosen.value)
    return
  const before = [...store.memberIds]
  auto.goal = chosen.value
  if (plan.principal)
    principalChange.requestAfterFight(plan.principal)
  store.setTeam(plan.team.map(m => m.id))
  mode.change = {
    before,
    text: t('components.multiExp.Settings.applied'),
  }
  mode.closeSheet()
}

const hideMaxLevel = useLocalStorage('multiExp.hideMaxLevel', false)
const hideMaxRarity = useLocalStorage('multiExp.hideMaxRarity', false)
const levelCap = computed(() => anomaly.active ? ANOMALY_MAX_LEVEL : BASE_MAX_LEVEL)
const rarityCap = computed(() => anomaly.active ? ANOMALY_MAX_RARITY : BASE_MAX_RARITY)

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

const legend = [
  { key: 'missing', cls: 'bg-amber-600/15 text-amber-800 dark:text-amber-200', icon: 'i-carbon:catalog' },
  { key: 'complete', cls: 'bg-emerald-600/15 text-emerald-800 dark:text-emerald-200', icon: 'i-carbon:checkmark-filled' },
  { key: 'new', cls: 'bg-emerald-700 text-white', icon: 'i-carbon:arrow-up' },
  { key: 'owned', cls: 'border border-dashed border-gray-500', icon: 'i-carbon:copy' },
  { key: 'item', cls: 'bg-emerald-700 text-white', icon: 'i-carbon:flash' },
]
const pool = computed(() => store.poolPercent)
const total = computed(() => Math.round(store.activeKeepRatio * 100 + store.sharePercent * store.receivers.length))
</script>

<template>
  <div class="flex flex-col gap-3 text-sm">
    <section class="box">
      <h3 class="font-bold">
        {{ t('components.multiExp.Settings.auto') }}
      </h3>
      <div class="grid grid-cols-2 gap-1">
        <UiButton v-for="g in goals" :key="g" size="sm" :variant="chosen === g ? 'solid' : 'outline'" :aria-pressed="chosen === g" @click="chosen = chosen === g ? null : g">
          {{ t(`components.multiExp.Settings.goal.${g}`) }}
        </UiButton>
      </div>
      <label class="check">
        <input v-model="auto.keepPrincipal" type="checkbox">
        <span>{{ t('components.multiExp.Settings.keepPrincipal', { gap: MULTI_EXP_MAX_LEVEL_GAP }) }}</span>
      </label>
      <label class="check">
        <input v-model="auto.autoReplace" type="checkbox">
        <span>{{ t('components.multiExp.Settings.autoReplace') }}</span>
      </label>
      <div v-if="preview" class="flex flex-col gap-1.5 border-t border-gray-200 pt-2 dark:border-gray-700">
        <p v-if="!preview.team.length">
          {{ t('components.multiExp.Settings.empty') }}
        </p>
        <template v-else>
          <p>
            <strong>{{ t('components.multiExp.Settings.team') }}</strong>
            {{ preview.team.map(m => `${t(m.base.name)} (${m.lvl})`).join(', ') }}
          </p>
          <p v-if="newPrincipal" class="text-amber-700 dark:text-amber-300">
            {{ t('components.multiExp.Settings.principalChange', { name: t(newPrincipal.base.name), lvl: newPrincipal.lvl, now: dex.activeShlagemon?.lvl }) }}
          </p>
          <UiButton @click="apply">
            {{ t('components.multiExp.Settings.apply') }}
          </UiButton>
        </template>
      </div>
    </section>

    <section class="box">
      <h3 class="flex justify-between font-bold">
        <span>{{ t('components.multiExp.Modal.objectivesTitle') }}</span>
        <span class="font-normal tabular-nums opacity-75">{{ store.completedCount }} / {{ store.objectives.length }}</span>
      </h3>
      <ul class="flex flex-col gap-1.5">
        <li v-for="objective in store.objectives" :key="objective.id" class="flex flex-col gap-0.5">
          <span class="flex items-center gap-2">
            <span :class="objective.done ? 'i-carbon:checkmark-filled text-green-600 dark:text-green-400' : 'i-carbon:circle-dash opacity-60'" class="shrink-0" role="img" :aria-label="t(`components.multiExp.Modal.${objective.done ? 'done' : 'todo'}`)" />
            <span class="min-w-0 flex-1">{{ objectiveLabel(objective) }}</span>
            <span class="shrink-0 tabular-nums opacity-75">{{ objective.current }} / {{ objective.target }}</span>
          </span>
          <UiProgressBar v-if="!objective.done" :value="objective.current" :max="objective.target" />
        </li>
      </ul>
    </section>

    <section class="box">
      <h3 class="font-bold">
        {{ t('components.multiExp.Settings.filters') }}
      </h3>
      <label class="check">
        <input v-model="hideMaxLevel" type="checkbox">
        <span>{{ t('components.multiExp.Modal.hideMaxLevel', { n: levelCap }) }}</span>
      </label>
      <label class="check">
        <input v-model="hideMaxRarity" type="checkbox">
        <span>{{ t('components.multiExp.Modal.hideMaxRarity', { n: rarityCap }) }}</span>
      </label>
    </section>

    <section class="box">
      <h3 class="font-bold">
        {{ t('components.multiExp.Settings.rules') }}
      </h3>
      <p>{{ t('components.multiExp.Settings.pool', { pool, total, full: Math.ceil(pool / 50) }) }}</p>
      <p>{{ t('components.multiExp.Modal.rule', { gap: MULTI_EXP_MAX_LEVEL_GAP }) }}</p>
      <ul class="flex flex-col gap-1 text-xs">
        <li v-for="item in legend" :key="item.key" class="flex items-center gap-2">
          <span class="h-5 w-8 flex shrink-0 items-center justify-center rounded-full" :class="item.cls"><span :class="item.icon" aria-hidden="true" /></span>
          <span>{{ t(`components.multiExp.Modal.legends.${item.key}`) }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.box {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border: 1px solid rgb(148 163 184 / 0.35);
  border-radius: 0.75rem;
  padding: 0.625rem;
}
.check {
  display: flex;
  min-height: 2rem;
  align-items: center;
  gap: 0.5rem;
}
.check input {
  width: 1.15rem;
  height: 1.15rem;
  flex-shrink: 0;
  accent-color: rgb(219 39 119);
}
</style>
