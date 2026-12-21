<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { ExpeditionMissionId, ExpeditionPost } from '~/utils/laboratoryExpedition'
import { storeToRefs } from 'pinia'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { useLaboratoryExpeditionStore } from '~/stores/laboratoryExpedition'
import { ultraChancePercent } from '~/utils/evolutionVariants'
import { canDoResources, expeditionMissions, expeditionOffers, expeditionRarityGain, expeditionShlagpur, monRarityGain, nextOfferRotationMs, postMismatch, RESOURCE_MIN_RARITY, RESOURCE_MULTIPLIER, WAVE_EXPEDITION_BOOST_MS } from '~/utils/laboratoryExpedition'
import { weeklyType } from '~/utils/laboratoryWeekly'

/** Feuille « nouvelle expédition » : choix de la mission, puis des Shlagémons de chaque poste. */
const open = defineModel<boolean>({ required: true })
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
const resourcesOk = computed(() => chosenMons.value.length > 0 && chosenMons.value.every(m => !!m && canDoResources(m)))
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
/** Missions déjà en cours : on ne peut pas relancer la même en parallèle. */
const running = computed(() => new Set(store.expeditions.map(e => e.mission)))
const autoFailed = ref(false)

/** En progression, un Shlagémon sans rareté à gagner (plafond atteint) n'est pas proposé. */
function usable(m: DexShlagemon) {
  if (!mission.value || mode.value === 'resources')
    return true
  return monRarityGain(mission.value, m, maxRarity.value) > 0
}
const isWide = ref(false)
const rarityGain = computed(() => mission.value
  ? expeditionRarityGain(mission.value)
  : 0)
const totalGain = computed(() => chosenMons.value.reduce((sum, m) => sum + (m
  ? monGain(m)
  : 0), 0))

function monGain(m: DexShlagemon) {
  return mission.value && mode.value === 'progress'
    ? monRarityGain(mission.value, m, maxRarity.value)
    : 0
}

watch(open, (v) => {
  if (!v) {
    reset()
    return
  }
  isWide.value = typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches
  const first = offers.value.find(id => !running.value.has(id))
  if (isWide.value && first)
    pickMission(first)
})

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
  if (post.minRarity)
    chips.push(t(`${k}.minRarity`, { rarity: post.minRarity }))
  return chips
}

function monName(m: DexShlagemon) {
  return t(m.base.name)
}

/** Shlagémons libres et conformes pour un poste, les moins avancés d'abord. */
function eligibleFor(index: number) {
  const post = mission.value!.posts[index]
  const taken = squad.value.filter((id, i) => id && i !== index)
  const all = dex.shlagemons.filter(m => !m.busy && !taken.includes(m.id) && (mode.value !== 'resources' || canDoResources(m)))
  const fit = all.filter(m => postMismatch(post, m) === null)
  const ok = fit.filter(usable).sort((a, b) => a.lvl - b.lvl)
  return {
    list: ok.slice(0, MAX_LISTED),
    hidden: Math.max(0, ok.length - MAX_LISTED),
    none: ok.length === 0,
    maxed: fit.length - ok.length,
  }
}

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

/** « Équipe auto » : le moins avancé qui peut encore progresser (ou, en ressources, qui a la rareté requise). */
function auto() {
  if (!mission.value)
    return
  const used: string[] = []
  squad.value = mission.value.posts.map((post) => {
    const found = dex.shlagemons
      .filter(m => !m.busy && m.id !== dex.activeShlagemon?.id && !used.includes(m.id) && postMismatch(post, m) === null && (mode.value !== 'resources' || canDoResources(m)) && usable(m))
      .sort((a, b) => a.lvl - b.lvl)[0]
    if (found)
      used.push(found.id)
    return found?.id ?? null
  })
  autoFailed.value = squad.value.some(id => !id)
  openPost.value = null
}

function canStaff(id: ExpeditionMissionId) {
  return expeditionMissions[id].posts.every(p => dex.shlagemons.some(m => !m.busy && postMismatch(p, m) === null && (mode.value === 'resources' || monRarityGain(expeditionMissions[id], m, maxRarity.value) > 0)))
}

function launch() {
  if (!mission.value || running.value.has(mission.value.id) || !complete.value || (mode.value === 'resources' && !resourcesOk.value))
    return
  if (store.start(mission.value.id, squad.value as string[], mode.value))
    open.value = false
}
</script>

<template>
  <UiModal v-model="open" :title="mission && !isWide ? t(`${k}.missions.${mission.id}.name`) : t(`${k}.title`)" size="xl">
    <div class="grid gap-4 md:grid-cols-[19rem_1fr]">
      <!-- Liste des missions -->
      <div class="flex flex-col gap-2.5 text-sm" :class="mission ? 'hidden md:flex' : 'flex'">
        <p class="text-xs opacity-70">
          {{ t(`${k}.rotation`, { time: rotation }) }}
        </p>
        <button
          v-for="id in offers"
          :key="id"
          type="button"
          class="min-h-11 flex flex-col gap-1.5 border rounded-xl bg-white p-3 text-left transition disabled:cursor-not-allowed hover:border-brand dark:bg-slate-900 disabled:opacity-50"
          :class="missionId === id ? 'border-brand ring-2 ring-brand/30' : ''"
          :disabled="running.has(id)"
          :aria-pressed="missionId === id"
          @click="pickMission(id)"
        >
          <span class="flex items-center justify-between gap-2">
            <span class="font-bold">{{ t(`${k}.missions.${id}.name`) }}</span>
            <span class="rounded-full bg-fuchsia-100 px-2 py-0.5 text-xs text-fuchsia-700 font-semibold dark:bg-fuchsia-500/20 dark:text-fuchsia-300">+{{ expeditionRarityGain(expeditionMissions[id]) }} {{ t(`${k}.rarityWord`) }} · +{{ expeditionRarityGain(expeditionMissions[id]) }} {{ t(`${k}.levelWord`) }}</span>
          </span>
          <span class="flex flex-wrap gap-1.5 text-xs font-semibold">
            <span class="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-white/10">{{ durationLabel(expeditionMissions[id].durationMs) }}</span>
            <span class="rounded bg-slate-100 px-1.5 py-0.5 dark:bg-white/10">{{ t(`${k}.postCount`, { n: expeditionMissions[id].posts.length }) }}</span>
            <span class="rounded bg-violet-100 px-1.5 py-0.5 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300"><UiNum :value="expeditionMissions[id].shlagpur" /> ShlagPur</span>
          </span>
          <span v-if="running.has(id)" class="text-xs font-semibold opacity-80">{{ t(`${k}.alreadyRunning`) }}</span>
          <span v-else-if="!canStaff(id)" class="text-xs text-red-600 font-semibold dark:text-red-400">{{ t(`${k}.nobody`) }}</span>
        </button>
      </div>

      <!-- Fiche mission + équipage -->
      <div v-if="mission" class="flex flex-col gap-3 text-sm">
        <div>
          <h3 class="text-lg font-bold">
            {{ t(`${k}.missions.${mission.id}.name`) }}
          </h3>
          <p class="text-xs opacity-70">
            {{ t(`${k}.returnIn`, { time: durationLabel(mission.durationMs) }) }} · {{ t(`${k}.postCount`, { n: mission.posts.length }) }}
          </p>
        </div>

        <div class="grid grid-cols-2 gap-2" role="group">
          <button
            type="button"
            class="min-h-11 border rounded-xl px-3 py-2 text-left"
            :class="mode === 'progress' ? 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/30 dark:bg-emerald-500/10' : 'bg-white dark:bg-slate-900'"
            :aria-pressed="mode === 'progress'"
            @click="mode = 'progress'"
          >
            <b class="block text-emerald-700 dark:text-emerald-300">{{ t(`${k}.modeProgress`) }}</b>
            <span class="text-xs opacity-80">{{ t(`${k}.modeProgressHint`) }}</span>
          </button>
          <button
            type="button"
            class="min-h-11 border rounded-xl px-3 py-2 text-left disabled:opacity-50"
            :class="mode === 'resources' ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-500/30 dark:bg-amber-500/10' : 'bg-white dark:bg-slate-900'"
            :aria-pressed="mode === 'resources'"
            :disabled="!anomaly.active"
            @click="mode = 'resources'"
          >
            <b class="block text-amber-700 dark:text-amber-300">{{ t(`${k}.modeResources`) }}</b>
            <span class="text-xs opacity-80">{{ anomaly.active ? t(`${k}.modeResourcesHint`, { n: RESOURCE_MULTIPLIER, rarity: RESOURCE_MIN_RARITY }) : t(`${k}.modeResourcesLocked`, { rarity: RESOURCE_MIN_RARITY }) }}</span>
          </button>
        </div>
        <p v-if="mode === 'progress' && ultraChance > 0" class="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800 font-semibold dark:bg-amber-500/10 dark:text-amber-300">
          {{ t(`${k}.ultraChance`, { n: ultraChance }) }}
        </p>
        <p v-if="mode === 'resources' && !resourcesOk && complete" class="rounded bg-red-50 px-2 py-1 text-xs text-red-700 font-semibold dark:bg-red-500/10 dark:text-red-300">
          {{ t(`${k}.needRarity`, { rarity: RESOURCE_MIN_RARITY }) }}
        </p>

        <div v-if="mode === 'progress'" class="border border-fuchsia-500 rounded-xl bg-fuchsia-50 p-3 dark:bg-fuchsia-500/10">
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

        <p v-if="autoFailed" class="rounded bg-red-50 px-2 py-1 text-xs text-red-700 font-semibold dark:bg-red-500/10 dark:text-red-300">
          {{ mode === 'resources' ? t(`${k}.autoFailResources`, { rarity: RESOURCE_MIN_RARITY }) : t(`${k}.autoFail`) }}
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
              <div v-if="chosenMons[i]" class="mt-1.5">
                <div class="relative h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div class="absolute inset-y-0 left-0 bg-slate-500" :style="{ width: `${Math.min(100, chosenMons[i]!.rarity / maxRarity * 100)}%` }" />
                  <div class="absolute inset-y-0 bg-fuchsia-500" :style="{ left: `${Math.min(100, chosenMons[i]!.rarity / maxRarity * 100)}%`, width: `${monGain(chosenMons[i]!) / maxRarity * 100}%` }" />
                </div>
                <div class="mt-0.5 text-xs opacity-80">
                  <template v-if="monGain(chosenMons[i]!) > 0">
                    {{ t(`${k}.rarityFromTo`, { from: chosenMons[i]!.rarity, to: chosenMons[i]!.rarity + monGain(chosenMons[i]!) }) }}
                    <b class="text-fuchsia-600 dark:text-fuchsia-300">(+{{ monGain(chosenMons[i]!) }})</b>
                    <span v-if="monGain(chosenMons[i]!) < rarityGain" class="opacity-70"> · {{ t(`${k}.capped`) }}</span>
                  </template>
                  <template v-else>
                    {{ t(`${k}.atMax`, { rarity: chosenMons[i]!.rarity }) }}
                  </template>
                </div>
              </div>
            </div>
            <UiButton size="sm" type="default" @click="openPost = openPost === i ? null : i">
              {{ chosenMons[i] ? t(`${k}.change`) : t(`${k}.choose`) }}
            </UiButton>
          </div>
          <div v-if="openPost === i" class="max-h-64 overflow-auto border-t">
            <p v-if="eligibleFor(i).none" class="p-3 text-xs opacity-70">
              {{ t(`${k}.noneEligible`) }}
              <template v-if="eligibleFor(i).maxed > 0">
                {{ t(`${k}.hiddenMaxed`, { count: eligibleFor(i).maxed }) }}
              </template>
            </p>
            <button
              v-for="m in eligibleFor(i).list"
              :key="m.id"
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
              <span class="text-xs font-bold" :class="monGain(m) > 0 ? 'text-fuchsia-600 dark:text-fuchsia-300' : 'opacity-50'">
                {{ monGain(m) > 0 ? `+${monGain(m)}` : t(`${k}.max`) }}
              </span>
            </button>
            <p v-if="eligibleFor(i).hidden" class="p-2 text-center text-xs opacity-60">
              {{ t(`${k}.moreHidden`, { count: eligibleFor(i).hidden }) }}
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

    <template v-if="mission" #footer>
      <div class="flex gap-2">
        <UiButton class="md:hidden" type="default" @click="missionId = null">
          {{ t(`${k}.back`) }}
        </UiButton>
        <UiButton class="flex-1" type="primary" :disabled="!complete || (mode === 'resources' && !resourcesOk)" @click="launch">
          {{ complete ? (mode === 'resources' ? t(`${k}.launchResources`, { n: shlagpur }) : t(`${k}.launchGain`, { n: totalGain })) : t(`${k}.complete`, { done: squad.filter(Boolean).length, total: mission.posts.length }) }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
