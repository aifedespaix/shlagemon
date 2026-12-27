<script setup lang="ts">
import type { Expedition, ExpeditionReturn } from '~/stores/laboratoryExpedition'
import { storeToRefs } from 'pinia'
import { profMerdant } from '~/data/characters/prof-merdant'
import { allShlagemons } from '~/data/shlagemons'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { toast } from '~/modules/toast'
import { useLaboratoryExpeditionStore } from '~/stores/laboratoryExpedition'
import { formatCountdown } from '~/utils/egg'
import { formatCompact } from '~/utils/formatCompact'
import { expeditionMissions, MAX_EXPEDITION_SLOTS } from '~/utils/laboratoryExpedition'
import { weeklyType } from '~/utils/laboratoryWeekly'
import { openAction } from '~/utils/notificationActions'

/** Accueil du laboratoire : le vaisseau, l'épreuve finale et les emplacements d'expédition. */
const props = defineProps<{ finaleUnlocked: boolean }>()
const emit = defineEmits<{ ship: [], finale: [] }>()
const audio = useAudioStore()
const { t, locale } = useI18n()
const { fmt } = useNumberFormat()
const dex = useShlagedexStore()
const store = useLaboratoryExpeditionStore()
const resistance = useResistanceStore()
const { expeditions, returning, slots, freeSlots, legendaryCount, now } = storeToRefs(store)
const k = 'components.laboratory.Hub'
const ek = 'components.laboratory.Expeditions'

const sheet = ref(false)
const anomaly = useAnomalyStore()
const boss = useFinalBossStore()
/** Qui attend, ou où en est le combat entamé. */
const finaleHint = computed(() => boss.index
  ? t(`${k}.finaleProgress`, { n: boss.index, total: boss.total })
  : t(`${k}.finaleHint`))
const storeOpen = ref(false)
// Demande venue du bouton « racheter des balls » : ouvre la Boutique à l'arrivée.
const ballShop = useBallShopStore()
watchEffect(() => {
  if (ballShop.labStoreRequested) {
    ballShop.labStoreRequested = false
    storeOpen.value = true
  }
})
const resistanceOpen = ref(false)
const croaModal = useCroaModal()
const weekName = computed(() => t(shlagemonTypes[weeklyType()].name))
/** Emplacements verrouillés montrés (les deux prochains). */
const locked = computed(() => Array.from({
  length: Math.min(2, MAX_EXPEDITION_SLOTS - slots.value),
}, (_, i) => slots.value + i + 1))

function monsOf(ids: string[]) {
  return ids.map(id => dex.shlagemons.find(m => m.id === id)).filter(m => !!m)
}

function progress(e: { startedAt: number, endsAt: number }) {
  return Math.min(100, Math.max(0, Math.round((now.value - e.startedAt) / (e.endsAt - e.startedAt) * 100)))
}

/** Expéditions et retours en cours, chacun à sa place. */
const cards = computed(() => {
  const list: ({ key: string, expedition: Expedition, back?: never } | { key: string, expedition?: never, back: ExpeditionReturn })[]
    = expeditions.value.map(e => ({ key: e.id, expedition: e }))
  returning.value.forEach(r => list.splice(r.index, 0, { key: r.id, back: r }))
  return list
})
/** Un retour garde sa place : elle n'est montrée libre qu'ensuite. */
const shownFree = computed(() => Math.max(0, freeSlots.value - returning.value.length))

function levelOf(id: string) {
  return dex.shlagemons.find(m => m.id === id)?.lvl ?? 0
}

function levelProgress(m: ExpeditionReturn['mons'][number]) {
  return m.to === m.from
    ? 100
    : Math.min(100, Math.max(0, Math.round((levelOf(m.id) - m.from) / (m.to - m.from) * 100)))
}

async function collect(id: string) {
  const loot = store.collect(id)
  if (loot) {
    audio.playSynthSfx('lbReturn')
    toast.success(t(`${ek}.collected`, {
      shlagpur: formatCompact(loot.shlagpur, locale.value),
    }), { category: 'money', level: 0, pop: true })
  }
  if (!loot)
    return
  // L'ultra shiny et le bilan arrivent après les niveaux et les évolutions.
  await loot.growth.done
  await useEvolutionStore().waitCalm()
  loot.growth.ultra.forEach(mon => useUltraSceneStore().push(mon))
  if (loot.growth.rarity) {
    toast.success(t(`${ek}.grown`, { n: loot.growth.rarity, count: loot.growth.mons }), {
      category: 'shlagemon',
      level: 1,
      action: openAction('dex'),
    })
  }
}
</script>

<template>
  <div class="h-full w-full overflow-auto p-3 sm:p-4" @pointerdown.stop>
    <div class="mx-auto max-w-5xl flex flex-col gap-4">
      <div class="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          class="min-h-20 flex flex-1 items-center gap-3 rounded-xl bg-brand p-4 text-left text-brand-on transition hover:brightness-110"
          @click="emit('ship')"
        >
          <span class="i-carbon-rocket text-3xl" />
          <span class="flex flex-col">
            <b class="text-lg">{{ t(`${k}.ship`) }}</b>
            <span class="text-sm opacity-90">{{ t(`${k}.shipHint`) }}</span>
          </span>
          <span class="i-carbon-chevron-right ml-auto text-xl opacity-80" />
        </button>
        <!-- Tant que Merdant tient, l'épreuve passe devant, à ses couleurs. -->
        <button
          v-if="props.finaleUnlocked"
          type="button"
          class="min-h-20 flex items-center gap-3 rounded-xl p-3 text-left transition"
          :class="anomaly.bossDefeated
            ? 'border bg-white hover:border-brand dark:bg-slate-900'
            : 'order-first flex-1 bg-slate-950 text-white ring-2 ring-violet-500 hover:brightness-125'"
          data-test="lab-finale"
          @click="emit('finale')"
        >
          <span v-if="anomaly.bossDefeated" class="i-carbon-trophy text-2xl" />
          <span v-else class="h-16 w-14 flex-none">
            <AnomalyAura active>
              <CharacterImage id="prof-merdant" :alt="profMerdant.name" class="h-full w-full object-contain" />
            </AnomalyAura>
          </span>
          <span class="flex flex-col">
            <b :class="anomaly.bossDefeated ? '' : 'text-lg'">{{ t(`${k}.finale`) }}</b>
            <span v-if="!anomaly.bossDefeated" class="text-sm opacity-90">{{ finaleHint }}</span>
          </span>
          <span v-if="!anomaly.bossDefeated" class="i-carbon-chevron-right ml-auto text-xl opacity-80" />
        </button>
      </div>

      <div v-if="anomaly.active" class="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          class="min-h-16 flex flex-1 items-center gap-3 border rounded-xl bg-white p-3 text-left transition hover:border-brand dark:bg-slate-900"
          @click="storeOpen = true"
        >
          <span class="i-carbon-shopping-cart text-2xl" />
          <span class="flex flex-col">
            <b>{{ t(`${k}.store`) }}</b>
            <span class="text-xs opacity-70">{{ t(`${k}.storeHint`) }}</span>
          </span>
        </button>
        <button
          type="button"
          class="min-h-16 flex flex-1 items-center gap-3 border rounded-xl bg-white p-3 text-left transition hover:border-brand dark:bg-slate-900"
          @click="resistanceOpen = true"
        >
          <span class="i-carbon-fire text-2xl" />
          <span class="flex flex-col">
            <b>{{ t(`${k}.resistance`) }}</b>
            <span class="text-xs opacity-70">{{ t(`${k}.resistanceHint`, { n: resistance.maxedCount, total: allShlagemons.length }) }}</span>
          </span>
        </button>
        <button
          v-if="resistance.croaUnlocked"
          type="button"
          class="min-h-16 flex flex-1 items-center gap-3 border rounded-xl bg-white p-3 text-left transition hover:border-brand dark:bg-slate-900"
          @click="croaModal.show()"
        >
          <span class="i-game-icons:galaxy text-2xl text-violet-500" />
          <span class="flex flex-col">
            <b>{{ t(`${k}.croa`) }}</b>
            <span class="text-xs opacity-70">{{ t(`${k}.croaHint`) }}</span>
          </span>
        </button>
        <div
          v-else
          class="min-h-16 flex flex-1 items-center gap-3 border border-slate-300 rounded-xl border-dashed p-3 opacity-80 dark:border-white/20"
        >
          <span class="i-carbon-locked shrink-0 text-2xl" aria-hidden="true" />
          <span class="flex flex-col">
            <b>{{ t(`${k}.croa`) }}</b>
            <span class="text-xs">{{ t(`${k}.croaLocked`) }}</span>
          </span>
        </div>
      </div>

      <section class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="text-xs font-bold tracking-wider uppercase opacity-70">
            {{ t(`${k}.expeditions`, { count: expeditions.length, max: slots }) }}
          </h2>
          <span class="rounded bg-violet-100 px-2 py-0.5 text-xs text-violet-700 font-semibold dark:bg-violet-500/20 dark:text-violet-300">
            {{ t(`${k}.legendaries`, { count: legendaryCount, slots }) }}
          </span>
        </div>

        <div class="grid grid-cols-1 gap-2.5 lg:grid-cols-4 sm:grid-cols-2">
          <template v-for="{ key, expedition: e, back } in cards" :key="key">
            <div v-if="back" class="min-h-28 flex flex-col gap-2 border border-brand rounded-xl bg-white p-3 ring-1 ring-brand dark:bg-slate-900" role="status">
              <b class="truncate">{{ t(`${ek}.missions.${back.mission}.name`) }}</b>
              <div v-for="m in back.mons" :key="m.id" class="flex items-center gap-2">
                <span v-for="mon in monsOf([m.id])" :key="mon.id" class="h-8 w-8 flex flex-none items-center justify-center overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                  <ShlagemonImage :id="mon.base.id" :shiny="mon.isShiny" :ultra="mon.isUltra" :alt="t(mon.base.name)" class="h-full w-full object-contain" />
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex justify-between gap-2 text-xs">
                    <span class="truncate">{{ monsOf([m.id]).map(mon => t(mon.base.name)).join() }}</span>
                    <b class="flex-none tabular-nums">{{ t(`${ek}.lvl`, { level: levelOf(m.id) }) }}<span v-if="m.to > m.from" class="text-fuchsia-600 dark:text-fuchsia-300"> +{{ levelOf(m.id) - m.from }}</span></b>
                  </div>
                  <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                    <div class="h-full bg-fuchsia-500" :style="{ width: `${levelProgress(m)}%` }" />
                  </div>
                </div>
              </div>
              <UiButton size="sm" type="valid" disabled>
                {{ back.done ? t(`${k}.collectDone`) : t(`${k}.collecting`) }}
              </UiButton>
            </div>
            <div
              v-else
              class="min-h-28 flex flex-col gap-2 border rounded-xl bg-white p-3 dark:bg-slate-900"
              :class="store.isReady(e!) ? 'border-green-600 ring-1 ring-green-600' : ''"
            >
              <div class="flex items-center justify-between gap-2">
                <b class="truncate">{{ t(`${ek}.missions.${e!.mission}.name`) }}</b>
                <span v-if="store.isReady(e!)" class="rounded bg-green-100 px-1.5 py-0.5 text-xs text-green-800 font-semibold dark:bg-green-500/20 dark:text-green-300">{{ t(`${k}.ready`) }}</span>
                <span v-else class="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums dark:bg-white/10">{{ formatCountdown(store.remainingMs(e!) / 1000) }}</span>
              </div>
              <div class="flex items-center gap-2">
                <div class="flex -space-x-2">
                  <span v-for="m in monsOf(e!.monIds)" :key="m.id" class="h-8 w-8 flex items-center justify-center overflow-hidden border-2 border-white rounded-full bg-slate-100 dark:border-slate-900 dark:bg-slate-700">
                    <ShlagemonImage :id="m.base.id" :shiny="m.isShiny" :ultra="m.isUltra" :alt="t(m.base.name)" class="h-full w-full object-contain" />
                  </span>
                </div>
                <span class="min-w-0 flex-1 truncate text-xs opacity-70">{{ monsOf(e!.monIds).map(m => t(m.base.name)).join(', ') }}</span>
              </div>
              <div class="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                <div class="h-full" :class="store.isReady(e!) ? 'bg-green-600' : 'bg-brand'" :style="{ width: `${store.isReady(e!) ? 100 : progress(e!)}%` }" />
              </div>
              <UiButton v-if="store.isReady(e!)" size="sm" type="valid" @click="collect(e!.id)">
                {{ t(`${k}.collect`, { shlagpur: fmt(expeditionMissions[e!.mission].shlagpur) }) }}
              </UiButton>
              <span v-else class="text-xs opacity-70">{{ t(`${k}.returns`, { shlagpur: expeditionMissions[e!.mission].shlagpur, box: t(`${ek}.box.${expeditionMissions[e!.mission].box}`) }) }}</span>
            </div>
          </template>

          <button
            v-for="n in shownFree"
            :key="`free-${n}`"
            type="button"
            class="min-h-28 flex flex-col items-center justify-center gap-1 border-2 border-slate-300 rounded-xl border-dashed p-3 text-center font-semibold opacity-80 transition dark:border-white/20 hover:border-brand hover:opacity-100"
            @click="sheet = true"
          >
            <span class="i-carbon-add text-xl" />
            {{ t(`${k}.free`) }}
            <span class="text-xs font-normal opacity-70">{{ t(`${k}.start`) }}</span>
          </button>

          <div
            v-for="n in locked"
            :key="`lock-${n}`"
            class="min-h-28 flex flex-col items-center justify-center gap-1 border-2 border-slate-300 rounded-xl border-dashed p-3 text-center text-xs opacity-60 dark:border-white/20"
          >
            <span class="i-carbon-locked text-lg" />
            <b>{{ t(`${k}.slot`, { n }) }}</b>
            {{ t(`${k}.unlock`, { count: n - 2 }) }}
          </div>
        </div>

        <p class="text-xs opacity-70">
          {{ t(`${k}.hint`) }} {{ t(`${k}.weekly`, { type: weekName }) }}
        </p>
      </section>
    </div>

    <LaboratoryExpeditions v-model="sheet" />
    <LaboratoryStore v-model="storeOpen" />
    <LaboratoryResistance v-model="resistanceOpen" />
  </div>
</template>
