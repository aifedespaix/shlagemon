<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { ExpeditionMissionId, ExpeditionPost } from '~/utils/laboratoryExpedition'
import { storeToRefs } from 'pinia'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { useLaboratoryExpeditionStore } from '~/stores/laboratoryExpedition'
import { ultraChancePercent } from '~/utils/evolutionVariants'
import { canDoResources, expeditionMissions, expeditionOffers, expeditionRarityGain, expeditionShlagpur, monProgress, nextOfferRotationMs, planSquad, postMismatch, RESOURCE_MIN_RARITY, RESOURCE_MULTIPLIER, WAVE_EXPEDITION_BOOST_MS } from '~/utils/laboratoryExpedition'
import { weeklyType } from '~/utils/laboratoryWeekly'

/** Feuille « nouvelle expédition » : choix de la mission, puis des Shlagémons de chaque poste. */
const open = defineModel<boolean>({ required: true })
const audio = useAudioStore()
const { t } = useI18n()
const dex = useShlagedexStore()
const store = useLaboratoryExpeditionStore()
const { now } = storeToRefs(store)
const k = 'components.laboratory.Expeditions'

const missionId = ref<ExpeditionMissionId | null>(null)
const squad = ref<(string | null)[]>([])
const openPost = ref<number | null>(null)
const MAX_LISTED = 40

const mission = computed(() => missionId.value ? expeditionMissions[missionId.value] : null)
const anomaly = useAnomalyStore()
const offers = computed(() => expeditionOffers(now.value, anomaly.active))
const rotation = computed(() => {
  const min = Math.ceil(nextOfferRotationMs(now.value) / 60000)
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`
})
const weekName = computed(() => t(shlagemonTypes[weeklyType()].name))
const chosenMons = computed(() => squad.value.map(id => id
  ? dex.shlagemons.find(m => m.id === id)
  : undefined))
const mode = ref<'progress' | 'resources'>('progress')
const ultraChance = computed(() => mission.value && anomaly.active
  ? ultraChancePercent(mission.value.durationMs)
  : 0)
const complete = computed(() => !!mission.value && squad.value.length === mission.value.posts.length && squad.value.every(Boolean))
const weekly = computed(() => chosenMons.value.some(m => m?.base.types.some(ty => ty.id === weeklyType())))
const shlagpur = computed(() => mission.value
  ? expeditionShlagpur(mission.value, weekly.value) * (mode.value === 'resources'
    ? RESOURCE_MULTIPLIER
    : 1)
  : 0)

const maxRarity = computed(() => anomaly.maxRarity)
const caps = computed(() => ({ maxRarity: anomaly.maxRarity, maxLevel: anomaly.maxLevel }))
/** Missions déjà en cours : on ne peut pas relancer la même en parallèle. */
const running = computed(() => new Set(store.expeditions.map(e => e.mission)))
const autoFailed = ref(false)
const isWide = ref(false)
const rarityGain = computed(() => mission.value
  ? expeditionRarityGain(mission.value)
  : 0)

function monGain(m: DexShlagemon, target = mission.value) {
  return target && mode.value === 'progress'
    ? monProgress(target, m, caps.value)
    : { rarity: 0, levels: 0 }
}

/** Gain total (rareté + niveaux), nul pour un Shlagémon au maximum. */
function gainScore(m: DexShlagemon, target = mission.value) {
  const g = monGain(m, target)
  return g.rarity + g.levels
}

const totalGain = computed(() => chosenMons.value.reduce((sum, m) => {
  const g = m
    ? monGain(m)
    : { rarity: 0, levels: 0 }
  return { rarity: sum.rarity + g.rarity, levels: sum.levels + g.levels }
}, { rarity: 0, levels: 0 }))
/** En progression, au moins un membre de l'équipe doit avoir quelque chose à gagner. */
const worthIt = computed(() => mode.value === 'resources' || totalGain.value.rarity + totalGain.value.levels > 0)

/** Shlagémons utilisables dans le mode courant, parmi `mons`. */
function inMode(mons: DexShlagemon[]) {
  return mode.value === 'resources'
    ? mons.filter(canDoResources)
    : mons
}

type MissionStatus = 'ready' | 'maxed' | 'busy' | 'none'

/** Peut-on former une équipe, et sinon pourquoi ? */
function missionStatus(id: ExpeditionMissionId): MissionStatus {
  const target = expeditionMissions[id]
  const gainOf = (m: DexShlagemon) => gainScore(m, target)
  const free = inMode(dex.shlagemons.filter(m => !m.busy))
  const plan = planSquad(target.posts, free, gainOf)
  if (plan.every(Boolean)) {
    const progresses = mode.value === 'resources' || free.some(m => plan.includes(m.id) && gainOf(m) > 0)
    return progresses ? 'ready' : 'maxed'
  }
  return planSquad(target.posts, inMode(dex.shlagemons)).every(Boolean)
    ? 'busy'
    : 'none'
}

const statuses = computed(() => Object.fromEntries(offers.value.map(id => [
  id,
  missionStatus(id),
])) as Record<ExpeditionMissionId, MissionStatus>)
const status = computed(() => mission.value
  ? missionStatus(mission.value.id)
  : null)

const statusClass: Record<MissionStatus | 'running', string> = {
  ready: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  maxed: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  busy: 'bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300',
  none: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  running: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300',
}

function rowStatus(id: ExpeditionMissionId) {
  return running.value.has(id)
    ? 'running'
    : statuses.value[id]
}

watch(open, (v) => {
  if (!v) {
    reset()
    return
  }
  isWide.value = typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
  const free = offers.value.filter(id => !running.value.has(id))
  const first = free.find(id => statuses.value[id] === 'ready') ?? free[0]
  if (isWide.value && first)
    pickMission(first)
})

/** Changer de mode garde les membres encore utilisables. */
function setMode(next: 'progress' | 'resources') {
  if (next === 'resources' && !anomaly.active)
    return
  mode.value = next
  autoFailed.value = false
  openPost.value = null
  squad.value = squad.value.map((id) => {
    const m = dex.shlagemons.find(x => x.id === id)
    return m && inMode([m]).length
      ? id
      : null
  })
}

function reset() {
  mode.value = 'progress'
  autoFailed.value = false
  missionId.value = null
  squad.value = []
  openPost.value = null
}

function durationLabel(ms: number) {
  const min = Math.round(ms / 60000)
  return min >= 60
    ? `${Math.floor(min / 60)} h${min % 60
      ? ` ${String(min % 60).padStart(2, '0')}`
      : ''}`
    : `${min} min`
}

function postChips(post: ExpeditionPost) {
  const chips: string[] = []
  if (post.types)
    chips.push(post.types.map(id => t(shlagemonTypes[id].name)).join(` ${t(`${k}.or`)} `))
  if (post.shiny)
    chips.push(t(`${k}.shiny`))
  if (post.legendary)
    chips.push(t(`${k}.legendary`))
  chips.push(t(`${k}.minLevel`, { level: post.minLevel }))
  const minRarity = Math.max(post.minRarity ?? 0, mode.value === 'resources'
    ? RESOURCE_MIN_RARITY
    : 0)
  if (minRarity)
    chips.push(t(`${k}.minRarity`, { rarity: minRarity }))
  return chips
}

function monName(m: DexShlagemon) {
  return t(m.base.name)
}

/** Shlagémons libres pour un poste : ceux qui progressent d'abord, puis ceux au maximum. */
function eligibleFor(index: number) {
  const post = mission.value!.posts[index]
  const taken = squad.value.filter((id, i) => id && i !== index)
  const all = inMode(dex.shlagemons.filter(m => !m.busy && !taken.includes(m.id)))
  const fit = all.filter(m => postMismatch(post, m) === null).sort((a, b) => a.lvl - b.lvl)
  const growing = fit.filter(m => mode.value === 'resources' || gainScore(m) > 0)
  const maxed = fit.filter(m => mode.value === 'progress' && gainScore(m) <= 0)
  const list = [
    ...growing,
    ...maxed,
  ].slice(0, MAX_LISTED)
  return {
    list,
    /** Position du premier Shlagémon au maximum dans la liste. */
    firstMaxed: maxed.length && growing.length < list.length
      ? growing.length
      : -1,
    total: fit.length,
  }
}

const openList = computed(() => openPost.value === null || !mission.value
  ? null
  : eligibleFor(openPost.value))

function pickMission(id: ExpeditionMissionId) {
  if (running.value.has(id))
    return
  autoFailed.value = false
  missionId.value = id
  squad.value = expeditionMissions[id].posts.map(() => null)
  openPost.value = null
}

function setPost(index: number, mon: DexShlagemon) {
  squad.value[index] = mon.id
  openPost.value = null
}

/**
 * « Équipe auto » : ceux qui peuvent progresser d'abord, les postes restants
 * complétés par des Shlagémons au maximum. Le principal reste au combat.
 */
function auto() {
  if (!mission.value)
    return
  const pool = inMode(dex.shlagemons.filter(m => !m.busy && m.id !== dex.activeShlagemon?.id))
  squad.value = planSquad(mission.value.posts, pool, m => gainScore(m))
  autoFailed.value = squad.value.some(id => !id)
  openPost.value = null
}

function launch() {
  if (!mission.value || running.value.has(mission.value.id) || !complete.value || !worthIt.value || !chosenMons.value.every(m => !!m && inMode([m]).length))
    return
  if (store.start(mission.value.id, squad.value as string[], mode.value)) {
    audio.playSynthSfx('lbLaunch')
    open.value = false
  }
}
</script>

<template>
  <UiModal v-model="open" :title="mission && !isWide ? t(`${k}.missions.${mission.id}.name`) : t(`${k}.title`)" size="xl" fill>
    <div class="min-h-0 flex flex-1 flex-col gap-3">
      <!-- Mode : il change les missions réalisables et les Shlagémons utilisables -->
      <div class="grid grid-cols-2 shrink-0 gap-1 rounded-xl bg-slate-100 p-1 text-sm dark:bg-white/10" role="group" :aria-label="t(`${k}.modeLabel`)">
        <button
          type="button"
          class="min-h-11 flex flex-col items-center justify-center rounded-lg px-2 py-1 text-center leading-tight"
          :class="mode === 'progress' ? 'bg-emerald-600 text-white shadow' : ''"
          :aria-pressed="mode === 'progress'"
          @click="setMode('progress')"
        >
          <b>{{ t(`${k}.modeProgress`) }}</b>
          <span class="text-xs opacity-90">{{ t(`${k}.modeProgressHint`) }}</span>
        </button>
        <button
          type="button"
          class="min-h-11 flex flex-col items-center justify-center rounded-lg px-2 py-1 text-center leading-tight disabled:cursor-not-allowed disabled:opacity-60"
          :class="mode === 'resources' ? 'bg-amber-600 text-white shadow' : ''"
          :aria-pressed="mode === 'resources'"
          :disabled="!anomaly.active"
          @click="setMode('resources')"
        >
          <b>{{ t(`${k}.modeResources`) }}</b>
          <span class="text-xs opacity-90">{{ anomaly.active ? t(`${k}.modeResourcesHint`, { n: RESOURCE_MULTIPLIER, rarity: RESOURCE_MIN_RARITY }) : t(`${k}.modeResourcesLocked`, { rarity: RESOURCE_MIN_RARITY }) }}</span>
        </button>
      </div>

      <div class="grid grid-rows-[minmax(0,1fr)] min-h-0 flex-1 gap-4 md:grid-cols-[19rem_minmax(0,1fr)]">
        <!-- Liste des missions, défilement propre -->
        <div class="min-h-0 flex-col gap-1.5 text-sm" :class="mission ? 'hidden md:flex' : 'flex'">
          <p class="shrink-0 text-xs opacity-70">
            {{ t(`${k}.rotation`, { time: rotation }) }}
          </p>
          <ul class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain border rounded-xl divide-y">
            <li v-for="id in offers" :key="id">
              <button
                type="button"
                class="min-h-14 w-full flex flex-col gap-0.5 border-l-4 px-2.5 py-2 text-left disabled:cursor-not-allowed hover:bg-slate-100 disabled:opacity-60 dark:hover:bg-white/10"
                :class="missionId === id ? 'border-l-brand bg-brand/10' : 'border-l-transparent'"
                :disabled="running.has(id)"
                :aria-pressed="missionId === id"
                @click="pickMission(id)"
              >
                <span class="flex items-center justify-between gap-2">
                  <span class="min-w-0 truncate font-bold">{{ t(`${k}.missions.${id}.name`) }}</span>
                  <span class="flex-none rounded-full px-2 py-0.5 text-xs font-semibold" :class="statusClass[rowStatus(id)]">{{ t(`${k}.status.${rowStatus(id)}`) }}</span>
                </span>
                <span class="flex flex-wrap items-center gap-x-2 text-xs">
                  <span class="opacity-70">{{ durationLabel(expeditionMissions[id].durationMs) }} · {{ t(`${k}.postCount`, { n: expeditionMissions[id].posts.length }) }}</span>
                  <b v-if="mode === 'progress'" class="text-fuchsia-700 dark:text-fuchsia-300">+{{ expeditionRarityGain(expeditionMissions[id]) }} {{ t(`${k}.rarityWord`) }} / {{ t(`${k}.levelWord`) }}</b>
                  <b v-else class="text-violet-700 dark:text-violet-300"><UiNum :value="expeditionMissions[id].shlagpur * RESOURCE_MULTIPLIER" /> ShlagPur</b>
                </span>
              </button>
            </li>
          </ul>
        </div>

        <!-- Fiche mission + équipage -->
        <div v-if="mission" class="tiny-scrollbar min-h-0 flex flex-col gap-3 overflow-y-auto overscroll-contain text-sm [&>*]:shrink-0">
          <div>
            <h3 class="hidden text-lg font-bold md:block">
              {{ t(`${k}.missions.${mission.id}.name`) }}
            </h3>
            <p class="text-xs opacity-70">
              {{ t(`${k}.returnIn`, { time: durationLabel(mission.durationMs) }) }} · {{ t(`${k}.postCount`, { n: mission.posts.length }) }}
            </p>
          </div>

          <div v-if="status === 'maxed'" class="border border-amber-500 rounded-xl bg-amber-50 p-3 dark:bg-amber-500/10">
            <b class="block text-amber-800 dark:text-amber-300">{{ t(`${k}.allMaxedTitle`) }}</b>
            <p class="text-xs">
              {{ anomaly.active ? t(`${k}.allMaxedResources`) : t(`${k}.allMaxedLocked`) }}
            </p>
            <UiButton v-if="anomaly.active" class="mt-2" size="sm" type="primary" @click="setMode('resources')">
              {{ t(`${k}.toResources`) }}
            </UiButton>
          </div>
          <p v-else-if="status === 'busy'" class="rounded bg-slate-100 px-2 py-1 text-xs font-semibold dark:bg-white/10">
            {{ t(`${k}.allBusy`) }}
          </p>
          <p v-else-if="status === 'none'" class="rounded bg-red-50 px-2 py-1 text-xs text-red-700 font-semibold dark:bg-red-500/10 dark:text-red-300">
            {{ mode === 'resources' ? t(`${k}.noneResources`, { rarity: RESOURCE_MIN_RARITY }) : t(`${k}.noneFits`) }}
          </p>
          <p v-if="mode === 'progress' && ultraChance > 0" class="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800 font-semibold dark:bg-amber-500/10 dark:text-amber-300">
            {{ t(`${k}.ultraChance`, { n: ultraChance }) }}
          </p>
          <div v-if="mode === 'progress' && status !== 'maxed'" class="border border-fuchsia-500 rounded-xl bg-fuchsia-50 p-3 dark:bg-fuchsia-500/10">
            <div class="text-fuchsia-700 font-bold dark:text-fuchsia-300">
              {{ t(`${k}.gainTitle`, { n: rarityGain }) }}
            </div>
            <div class="text-xs opacity-80">
              {{ t(`${k}.gainHint`) }}
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            <span class="rounded bg-violet-100 px-2 py-0.5 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
              <UiNum :value="shlagpur" /> ShlagPur<template v-if="weekly"> (+50 %)</template>
            </span>
            <span class="rounded bg-violet-100 px-2 py-0.5 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">{{ t(`${k}.box.${mission.box}`) }}</span>
          </div>
          <p v-if="!weekly" class="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            {{ t(`${k}.weeklyHint`, { type: weekName }) }}
          </p>

          <div class="flex items-center justify-between">
            <h3 class="text-xs font-bold tracking-wider uppercase opacity-70">
              {{ t(`${k}.team`) }}
            </h3>
            <UiButton size="sm" type="default" @click="auto">
              {{ t(`${k}.auto`) }}
            </UiButton>
          </div>

          <p v-if="autoFailed && status === 'ready'" class="rounded bg-red-50 px-2 py-1 text-xs text-red-700 font-semibold dark:bg-red-500/10 dark:text-red-300">
            {{ t(`${k}.autoFail`) }}
          </p>

          <div v-for="(post, i) in mission.posts" :key="i" class="border rounded-xl bg-white dark:bg-slate-900">
            <div class="flex items-center gap-3 p-2.5">
              <div class="h-11 w-11 flex flex-none items-center justify-center overflow-hidden rounded-lg bg-slate-100 dark:bg-white/10">
                <ShlagemonImage v-if="chosenMons[i]" :id="chosenMons[i]!.base.id" :shiny="chosenMons[i]!.isShiny" :ultra="chosenMons[i]!.isUltra" :alt="monName(chosenMons[i]!)" class="h-full w-full object-contain" />
                <span v-else class="opacity-50">?</span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="truncate font-bold">
                  <template v-if="mission.posts.length > 1">
                    {{ t(`${k}.post`, { n: i + 1 }) }} ·
                  </template>
                  <template v-if="chosenMons[i]">
                    {{ monName(chosenMons[i]!) }} <span class="text-xs font-normal opacity-60">{{ t(`${k}.lvl`, { level: chosenMons[i]!.lvl }) }}</span>
                  </template>
                  <template v-else>
                    {{ t(`${k}.toFill`) }}
                  </template>
                </div>
                <div class="mt-0.5 flex flex-wrap gap-1">
                  <span
                    v-for="chip in postChips(post)"
                    :key="chip"
                    class="rounded px-1.5 py-0.5 text-xs font-semibold"
                    :class="chosenMons[i] ? 'bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300' : 'bg-slate-100 dark:bg-white/10'"
                  >{{ chip }}</span>
                </div>
                <div v-if="chosenMons[i] && mode === 'progress'" class="mt-1.5">
                  <div class="relative h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div class="absolute inset-y-0 left-0 bg-slate-500" :style="{ width: `${Math.min(100, chosenMons[i]!.rarity / maxRarity * 100)}%` }" />
                    <div class="absolute inset-y-0 bg-fuchsia-500" :style="{ left: `${Math.min(100, chosenMons[i]!.rarity / maxRarity * 100)}%`, width: `${monGain(chosenMons[i]!).rarity / maxRarity * 100}%` }" />
                  </div>
                  <div class="mt-0.5 text-xs opacity-80">
                    <template v-if="gainScore(chosenMons[i]!) > 0">
                      {{ t(`${k}.rarityFromTo`, { from: chosenMons[i]!.rarity, to: chosenMons[i]!.rarity + monGain(chosenMons[i]!).rarity }) }}
                      <b class="text-fuchsia-600 dark:text-fuchsia-300">{{ t(`${k}.gains`, { ...monGain(chosenMons[i]!) }) }}</b>
                    </template>
                    <template v-else>
                      {{ t(`${k}.atMax`) }}
                    </template>
                  </div>
                </div>
              </div>
              <UiButton size="sm" type="default" @click="openPost = openPost === i ? null : i">
                {{ chosenMons[i] ? t(`${k}.change`) : t(`${k}.choose`) }}
              </UiButton>
            </div>
            <div v-if="openPost === i && openList" class="max-h-64 overflow-auto border-t">
              <p v-if="!openList.total" class="p-3 text-xs opacity-70">
                {{ t(`${k}.noneEligible`) }}
              </p>
              <template v-for="(m, row) in openList.list" :key="m.id">
                <p v-if="row === openList.firstMaxed" class="bg-amber-50 px-3 py-1.5 text-xs text-amber-800 font-semibold dark:bg-amber-500/10 dark:text-amber-300">
                  {{ t(`${k}.maxedSection`) }}
                </p>
                <button
                  type="button"
                  class="min-h-12 w-full flex items-center gap-3 border-b px-3 py-1.5 text-left last:border-b-0 hover:bg-slate-100 dark:hover:bg-white/10"
                  @click="setPost(i, m)"
                >
                  <span class="h-9 w-9 flex flex-none items-center justify-center overflow-hidden rounded bg-slate-100 dark:bg-white/10">
                    <ShlagemonImage :id="m.base.id" :shiny="m.isShiny" :ultra="m.isUltra" :alt="monName(m)" class="h-full w-full object-contain" />
                  </span>
                  <span class="min-w-0 flex-1 truncate">
                    <b>{{ monName(m) }}</b>
                    <span class="ml-1 text-xs opacity-60">{{ m.base.types.map(ty => t(shlagemonTypes[ty.id].name)).join('/') }} · {{ t(`${k}.lvl`, { level: m.lvl }) }} · {{ t(`${k}.rarity`, { rarity: m.rarity }) }}</span>
                  </span>
                  <span v-if="mode === 'progress'" class="flex-none text-xs font-bold" :class="gainScore(m) > 0 ? 'text-fuchsia-600 dark:text-fuchsia-300' : 'opacity-50'">
                    {{ gainScore(m) > 0 ? t(`${k}.gains`, { ...monGain(m) }) : t(`${k}.max`) }}
                  </span>
                </button>
              </template>
              <p v-if="openList.total > openList.list.length" class="p-2 text-center text-xs opacity-60">
                {{ t(`${k}.shownOf`, { shown: openList.list.length, total: openList.total }) }}
              </p>
            </div>
          </div>

          <p class="text-xs opacity-70">
            {{ t(`${k}.busyNote`) }} {{ t(`${k}.boost`, { minutes: WAVE_EXPEDITION_BOOST_MS / 60000 }) }}
          </p>
        </div>
        <p v-else class="hidden self-center text-center text-sm opacity-60 md:block">
          {{ t(`${k}.pickMission`) }}
        </p>
      </div>
    </div>

    <template v-if="mission" #footer>
      <div class="flex gap-2">
        <UiButton class="md:hidden" type="default" @click="missionId = null">
          {{ t(`${k}.back`) }}
        </UiButton>
        <UiButton class="flex-1" type="primary" :disabled="!complete || !worthIt" @click="launch">
          {{ !complete ? t(`${k}.complete`, { done: squad.filter(Boolean).length, total: mission.posts.length }) : mode === 'resources' ? t(`${k}.launchResources`, { n: shlagpur }) : worthIt ? t(`${k}.launchGain`, { ...totalGain }) : t(`${k}.nothingToGain`) }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
