<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { ExpeditionMissionId, ExpeditionPost } from '~/utils/laboratoryExpedition'
import { storeToRefs } from 'pinia'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { useLaboratoryExpeditionStore } from '~/stores/laboratoryExpedition'
import { expeditionMissions, expeditionOffers, expeditionShlagpur, nextOfferRotationMs, postMismatch, WAVE_EXPEDITION_BOOST_MS } from '~/utils/laboratoryExpedition'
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
const complete = computed(() => !!mission.value && squad.value.length === mission.value.posts.length && squad.value.every(Boolean))
const weekly = computed(() => chosenMons.value.some(m => m?.base.types.some(ty => ty.id === weeklyType())))
const shlagpur = computed(() => mission.value
  ? expeditionShlagpur(mission.value, weekly.value)
  : 0)

watch(open, (v) => {
  if (!v)
    reset()
})

function reset() {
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
  const all = dex.shlagemons.filter(m => !m.busy && !taken.includes(m.id))
  const ok = all.filter(m => postMismatch(post, m) === null).sort((a, b) => a.lvl - b.lvl)
  return {
    list: ok.slice(0, MAX_LISTED),
    hidden: Math.max(0, ok.length - MAX_LISTED),
    none: ok.length === 0,
  }
}

function pickMission(id: ExpeditionMissionId) {
  missionId.value = id
  squad.value = expeditionMissions[id].posts.map(() => null)
  openPost.value = null
}

function setPost(index: number, mon: DexShlagemon) {
  squad.value[index] = mon.id
  openPost.value = null
}

/** « Équipe auto » : le moins avancé qui convient à chaque poste, pour garder les meilleurs. */
function auto() {
  if (!mission.value)
    return
  const used: string[] = []
  squad.value = mission.value.posts.map((post) => {
    const found = dex.shlagemons
      .filter(m => !m.busy && m.id !== dex.activeShlagemon?.id && !used.includes(m.id) && postMismatch(post, m) === null)
      .sort((a, b) => a.lvl - b.lvl)[0]
    if (found)
      used.push(found.id)
    return found?.id ?? null
  })
  openPost.value = null
}

function canStaff(id: ExpeditionMissionId) {
  return expeditionMissions[id].posts.every(p => dex.shlagemons.some(m => !m.busy && postMismatch(p, m) === null))
}

function launch() {
  if (!mission.value || !complete.value)
    return
  if (store.start(mission.value.id, squad.value as string[]))
    open.value = false
}
</script>

<template>
  <UiModal v-model="open" :title="mission ? t(`${k}.missions.${mission.id}.name`) : t(`${k}.pickMission`)" size="md">
    <div v-if="!mission" class="flex flex-col gap-3 text-sm">
      <p class="text-xs opacity-70">
        {{ t(`${k}.rotation`, { time: rotation }) }}
      </p>
      <button
        v-for="id in offers"
        :key="id"
        type="button"
        class="flex flex-col gap-2 border rounded-xl bg-white p-3 text-left hover:border-brand dark:bg-slate-900"
        @click="pickMission(id)"
      >
        <span class="flex items-center justify-between gap-2">
          <span class="font-bold">{{ t(`${k}.missions.${id}.name`) }}</span>
          <span class="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold dark:bg-white/10">{{ durationLabel(expeditionMissions[id].durationMs) }}</span>
        </span>
        <span class="flex flex-wrap gap-1.5">
          <template v-for="(post, i) in expeditionMissions[id].posts" :key="i">
            <span v-for="chip in postChips(post)" :key="chip" class="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold dark:bg-white/10">
              {{ chip }}
            </span>
          </template>
        </span>
        <span class="flex flex-wrap items-center justify-between gap-2">
          <span class="flex gap-1.5 text-xs font-semibold">
            <span class="rounded bg-violet-100 px-1.5 py-0.5 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300"><UiNum :value="expeditionMissions[id].shlagpur" /> ShlagPur</span>
            <span class="rounded bg-violet-100 px-1.5 py-0.5 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">{{ t(`${k}.box.${expeditionMissions[id].box}`) }}</span>
          </span>
          <span v-if="!canStaff(id)" class="text-xs text-red-600 font-semibold dark:text-red-400">{{ t(`${k}.nobody`) }}</span>
        </span>
      </button>
    </div>

    <div v-else class="flex flex-col gap-3 text-sm">
      <div class="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
        <span class="rounded bg-slate-100 px-2 py-0.5 dark:bg-white/10">{{ durationLabel(mission.durationMs) }}</span>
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

      <div v-for="(post, i) in mission.posts" :key="i" class="border rounded-xl bg-white dark:bg-slate-900">
        <div class="flex items-center gap-3 p-2.5">
          <div class="h-11 w-11 flex flex-none items-center justify-center overflow-hidden rounded-lg bg-slate-100 dark:bg-white/10">
            <ShlagemonImage v-if="chosenMons[i]" :id="chosenMons[i]!.base.id" :shiny="chosenMons[i]!.isShiny" :alt="monName(chosenMons[i]!)" class="h-full w-full object-contain" />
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
          </div>
          <UiButton size="sm" type="default" @click="openPost = openPost === i ? null : i">
            {{ chosenMons[i] ? t(`${k}.change`) : t(`${k}.choose`) }}
          </UiButton>
        </div>
        <div v-if="openPost === i" class="max-h-64 overflow-auto border-t">
          <p v-if="eligibleFor(i).none" class="p-3 text-xs opacity-70">
            {{ t(`${k}.noneEligible`) }}
          </p>
          <button
            v-for="m in eligibleFor(i).list"
            :key="m.id"
            type="button"
            class="min-h-12 w-full flex items-center gap-3 border-b px-3 py-1.5 text-left last:border-b-0 hover:bg-slate-100 dark:hover:bg-white/10"
            @click="setPost(i, m)"
          >
            <span class="h-9 w-9 flex flex-none items-center justify-center overflow-hidden rounded bg-slate-100 dark:bg-white/10">
              <ShlagemonImage :id="m.base.id" :shiny="m.isShiny" :alt="monName(m)" class="h-full w-full object-contain" />
            </span>
            <span class="min-w-0 flex-1 truncate">
              <b>{{ monName(m) }}</b>
              <span class="ml-1 text-xs opacity-60">{{ m.base.types.map(ty => t(shlagemonTypes[ty.id].name)).join('/') }} · {{ t(`${k}.lvl`, { level: m.lvl }) }} · {{ t(`${k}.rarity`, { rarity: m.rarity }) }}</span>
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

    <template v-if="mission" #footer>
      <div class="flex gap-2">
        <UiButton type="default" @click="reset">
          {{ t(`${k}.back`) }}
        </UiButton>
        <UiButton class="flex-1" type="primary" :disabled="!complete" @click="launch">
          {{ complete ? t(`${k}.launch`) : t(`${k}.complete`, { done: squad.filter(Boolean).length, total: mission.posts.length }) }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
