<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY, BASE_MAX_LEVEL, BASE_MAX_RARITY } from '~/constants/progression'
import { getArena } from '~/data/arenas'
import { multiExp as multiExpItem } from '~/data/items'
import { toast } from '~/modules/toast'
import { MULTI_EXP_MAX_LEVEL_GAP } from '~/utils/fatigue'
import { getMultiExpHint, multiExpHintRank } from '~/utils/multiExpHint'

/**
 * Manage the Multi-EXP list: who shares the XP, how much each gets, and the
 * objectives that open more slots.
 */
const store = useMultiExpStore()
const modal = useMultiExpModalStore()
const dex = useShlagedexStore()
const { t } = useI18n()

const detailModal = useDexDetailModalStore()
const showPicker = ref(false)
const lineage = useLineageStore()
/** Ordre d'affichage : celui de la liste, ou les évolutions les plus proches d'abord. */
const sortByEvolution = ref(false)
const legendOpen = ref(false)

/** Objectifs repliables ; sans choix mémorisé, repliés dès que tous sont atteints. */
const objectivesPref = useLocalStorage<boolean | null>('multiExp.objectivesOpen', null, {
  // Sérialiseur explicite : sans lui, « false » relu serait une chaîne truthy et le repli ne serait jamais mémorisé.
  serializer: {
    read: (raw: string) => (raw === 'true'
      ? true
      : raw === 'false'
        ? false
        : null),
    write: (v: boolean | null) => (v === null
      ? ''
      : String(v)),
  },
})
const allObjectivesDone = computed(() => store.objectives.every(o => o.done))
const objectivesOpen = computed({
  get: () => objectivesPref.value ?? !allObjectivesDone.value,
  set: (v: boolean) => { objectivesPref.value = v },
})

const rows = computed(() => {
  const list = store.members.map(mon => ({
    mon,
    rank: multiExpHintRank(getMultiExpHint(mon, lineage.ownedIds, lineage.statusOf(mon.base.id))),
  }))
  return sortByEvolution.value
    ? [...list].sort((a, b) => a.rank - b.rank)
    : list
})

const STATUS_ICON = {
  gains: 'i-carbon:checkmark-filled',
  principal: 'i-carbon:star-filled',
  exhausted: 'i-mdi:sleep-off',
  tooLow: 'i-carbon:arrow-down',
  locked: 'i-carbon:locked',
  maxed: 'i-carbon:upgrade',
  frozen: 'i-mdi:snowflake',
} as const

const memberIds = computed(() => store.members.map(m => m.id))
const freeSlots = computed(() => Math.max(0, store.slots - store.members.length))
const lockedSlots = computed(() => store.maxSlots - store.slots)
const share = computed(() => Math.round(store.sharePercent * 10) / 10)

/** Once the list is full, only current members can be picked (to remove them). */
const disabledIds = computed(() => dex.shlagemons
  .filter(m => m.busy || (store.isFull && !store.isMember(m.id)))
  .map(m => m.id))

/** Masquer du sélecteur ceux qui ont déjà atteint le plafond (100, ou 200 après l'anomalie). */
const anomaly = useAnomalyStore()
const hideMaxLevel = useLocalStorage('multiExp.hideMaxLevel', false)
const hideMaxRarity = useLocalStorage('multiExp.hideMaxRarity', false)
const levelCap = computed(() => anomaly.active ? ANOMALY_MAX_LEVEL : BASE_MAX_LEVEL)
const rarityCap = computed(() => anomaly.active ? ANOMALY_MAX_RARITY : BASE_MAX_RARITY)
const candidates = computed(() => dex.shlagemons.filter(m => !store.isMember(m.id)))
const maxLevelIds = computed(() => candidates.value.filter(m => m.lvl >= levelCap.value).map(m => m.id))
const maxRarityIds = computed(() => candidates.value.filter(m => m.rarity >= rarityCap.value).map(m => m.id))
/** Un membre de la liste ne disparaît jamais : on ne masque que les candidats. */
const hiddenIds = computed(() => [
  ...new Set([
    ...(hideMaxLevel.value
      ? maxLevelIds.value
      : []),
    ...(hideMaxRarity.value
      ? maxRarityIds.value
      : []),
  ]),
])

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

const legendItems = computed(() => [
  {
    key: 'missing',
    cls: 'pill-missing',
    icon: 'i-carbon:catalog',
    text: '2',
  },
  {
    key: 'complete',
    cls: 'pill-complete',
    icon: 'i-carbon:checkmark-filled',
    text: '',
  },
  {
    key: 'new',
    cls: 'pill-new',
    icon: 'i-carbon:arrow-up',
    text: t('components.multiExp.Hints.levelShort', { n: 'N' }),
  },
  {
    key: 'owned',
    cls: 'pill-owned',
    icon: 'i-carbon:copy',
    text: t('components.multiExp.Hints.levelShort', { n: 'N' }),
  },
  {
    key: 'item',
    cls: 'pill-new',
    icon: 'i-carbon:flash',
    text: t('components.multiExp.Hints.itemShort'),
  },
])

const confirmClean = ref(false)
watch(() => store.ineligible.length, (n) => {
  if (!n)
    confirmClean.value = false
})
function cleanIneligible() {
  const gone = store.removeIneligible()
  confirmClean.value = false
  toast.success(t('components.multiExp.Modal.cleaned', { count: gone.length }), { category: 'shlagemon', level: 1 })
}

function onPick(mon: DexShlagemon) {
  store.toggle(mon.id)
}
</script>

<template>
  <UiModal v-model="modal.isVisible" fill>
    <template #title>
      <span :class="[multiExpItem.icon, multiExpItem.iconClass]" class="text-2xl" aria-hidden="true" />
      {{ t(multiExpItem.name) }}
    </template>
    <div class="min-h-full flex flex-col gap-4">
      <p v-if="!store.unlocked" class="text-sm">
        {{ t('components.multiExp.Modal.locked') }}
      </p>

      <section v-else class="flex flex-1 flex-col gap-2" :aria-label="t('components.multiExp.Modal.listTitle')">
        <MultiExpBadges />
        <p class="text-sm">
          {{ t('components.multiExp.Modal.summary', { count: store.members.length, slots: store.slots, pool: store.poolPercent }) }}
          <template v-if="store.receivers.length">
            {{ t('components.multiExp.Modal.share', { share }) }}
          </template>
        </p>
        <p class="rule flex items-start gap-2 text-xs">
          <span class="i-carbon:information mt-0.5 shrink-0 text-base" aria-hidden="true" />
          <span>
            {{ t('components.multiExp.Modal.rule', { gap: MULTI_EXP_MAX_LEVEL_GAP }) }}
            <strong v-if="dex.activeShlagemon">{{ t('components.multiExp.Modal.ruleNow', { lvl: dex.activeShlagemon.lvl, min: Math.max(1, dex.activeShlagemon.lvl - MULTI_EXP_MAX_LEVEL_GAP) }) }}</strong>
          </span>
        </p>
        <div v-if="store.members.length > 1" class="flex items-center justify-between gap-2">
          <UiButton
            size="xs"
            variant="ghost"
            :aria-pressed="sortByEvolution"
            @click="sortByEvolution = !sortByEvolution"
          >
            <span :class="sortByEvolution ? 'i-carbon:checkbox-checked-filled' : 'i-carbon:checkbox'" aria-hidden="true" />
            {{ t('components.multiExp.Modal.sortByEvolution') }}
          </UiButton>
          <UiButton
            size="xs"
            variant="ghost"
            :aria-expanded="legendOpen"
            @click="legendOpen = !legendOpen"
          >
            <span class="i-carbon:information" aria-hidden="true" />
            {{ t('components.multiExp.Modal.legend') }}
          </UiButton>
        </div>
        <ul
          v-if="legendOpen && store.members.length"
          class="flex flex-col gap-1 rounded-lg bg-gray-100 p-2 text-xs dark:bg-white/5"
          :aria-label="t('components.multiExp.Modal.legend')"
        >
          <li v-for="item in legendItems" :key="item.key" class="flex items-center gap-2">
            <span class="legend-pill" :class="item.cls"><span :class="item.icon" aria-hidden="true" />{{ item.text }}</span>
            <span>{{ t(`components.multiExp.Modal.legends.${item.key}`) }}</span>
          </li>
        </ul>
        <ul
          v-if="store.members.length"
          class="member-list tiny-scrollbar min-h-44 flex flex-1 flex-col gap-1 overflow-y-auto overscroll-contain pr-1"
          :aria-label="t('components.multiExp.Modal.listTitle')"
        >
          <li
            v-for="{ mon } in rows"
            :key="mon.id"
            class="flex items-center gap-2 border border-gray-200 rounded-lg px-2 py-1 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
            :class="{ 'row-low': store.status(mon) === 'tooLow' }"
          >
            <button
              type="button"
              class="min-w-0 flex flex-1 items-center gap-2 rounded text-left"
              :aria-label="t('components.multiExp.Modal.openDetail', { name: t(mon.base.name) })"
              @click="detailModal.open(mon)"
            >
              <span class="h-9 w-9 flex shrink-0 items-center justify-center overflow-hidden">
                <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="max-h-9 max-w-9 object-contain" />
              </span>
              <span class="min-w-0 flex flex-1 flex-col leading-tight">
                <span class="truncate text-base font-semibold">{{ t(mon.base.name) }}</span>
                <span v-if="mon.id === dex.activeShlagemon?.id" class="truncate text-xs opacity-75">
                  {{ t('components.multiExp.Modal.active') }}
                </span>
                <MultiExpHints :mon="mon" class="mt-0.5" />
                <MultiExpLevelGap :mon="mon" class="mt-0.5" />
                <span v-if="store.status(mon) !== 'tooLow'" class="status mt-0.5 inline-flex items-center gap-1 text-xs font-semibold" :class="`status-${store.status(mon)}`">
                  <span :class="STATUS_ICON[store.status(mon)]" aria-hidden="true" />
                  {{ t(`components.multiExp.Modal.status.${store.status(mon)}`, { gap: MULTI_EXP_MAX_LEVEL_GAP }) }}
                </span>
                <ShlagemonFatigueBar :mon="mon" class="mt-1" />
              </span>
              <span class="shrink-0 whitespace-nowrap text-sm tabular-nums">{{ t('components.multiExp.Modal.level', { lvl: mon.lvl }) }}</span>
            </button>
            <UiButton
              size="xs"
              variant="ghost"
              tone="danger"
              icon
              :aria-label="t('components.multiExp.Modal.remove', { name: t(mon.base.name) })"
              @click="store.remove(mon.id)"
            >
              <span class="i-carbon:close" aria-hidden="true" />
            </UiButton>
          </li>
        </ul>
        <div v-if="store.ineligible.length" class="clean flex flex-col gap-2 rounded-lg p-2 text-sm">
          <template v-if="!confirmClean">
            <p>{{ t('components.multiExp.Modal.cleanHint', { count: store.ineligible.length }) }}</p>
            <UiButton size="sm" variant="tonal" tone="danger" @click="confirmClean = true">
              <span class="i-carbon:trash-can" aria-hidden="true" />
              {{ t('components.multiExp.Modal.clean', { count: store.ineligible.length }) }}
            </UiButton>
          </template>
          <template v-else>
            <p class="font-semibold">
              {{ t('components.multiExp.Modal.cleanConfirm', { count: store.ineligible.length }) }}
            </p>
            <ul class="flex flex-col gap-0.5 text-xs">
              <li v-for="item in store.ineligible" :key="item.mon.id">
                <strong>{{ t(item.mon.base.name) }}</strong> ({{ t('components.multiExp.Modal.level', { lvl: item.mon.lvl }) }}) : {{ t(`components.multiExp.Modal.cleanReason.${item.reason}`, { gap: MULTI_EXP_MAX_LEVEL_GAP }) }}
              </li>
            </ul>
            <div class="flex gap-2">
              <UiButton size="sm" variant="ghost" class="flex-1" @click="confirmClean = false">
                {{ t('components.multiExp.Modal.cleanCancel') }}
              </UiButton>
              <UiButton size="sm" tone="danger" class="flex-1" @click="cleanIneligible">
                {{ t('components.multiExp.Modal.cleanOk') }}
              </UiButton>
            </div>
          </template>
        </div>
        <p v-if="freeSlots > 0" class="border border-gray-300 rounded-lg border-dashed px-2 py-1 text-center text-sm opacity-75 dark:border-gray-600">
          {{ t('components.multiExp.Modal.freeSlots', { n: freeSlots }) }}
        </p>
        <UiButton
          v-if="freeSlots > 0 || store.members.length"
          variant="tonal"
          @click="showPicker = true"
        >
          {{ t('components.multiExp.Modal.edit') }}
        </UiButton>
        <p v-if="lockedSlots > 0" class="text-xs opacity-75">
          {{ t('components.multiExp.Modal.lockedSlots', { n: lockedSlots }) }}
        </p>
      </section>

      <section class="flex shrink-0 flex-col gap-2 border-t border-gray-200 pt-2 dark:border-gray-700" :aria-label="t('components.multiExp.Modal.objectivesTitle')">
        <button
          type="button"
          class="flex items-center justify-between gap-2 rounded text-left font-bold"
          :aria-expanded="objectivesOpen"
          @click="objectivesOpen = !objectivesOpen"
        >
          <span>{{ t('components.multiExp.Modal.objectivesTitle') }}</span>
          <span class="flex shrink-0 items-center gap-1 text-sm font-normal opacity-75">
            <span class="tabular-nums">{{ store.objectives.filter(o => o.done).length }} / {{ store.objectives.length }}</span>
            <span :class="objectivesOpen ? 'i-carbon:chevron-up' : 'i-carbon:chevron-down'" aria-hidden="true" />
          </span>
        </button>
        <ul v-show="objectivesOpen" class="tiny-scrollbar max-h-[18dvh] flex flex-col gap-2 overflow-y-auto overscroll-contain pr-1">
          <li v-for="objective in store.objectives" :key="objective.id" class="flex flex-col gap-1">
            <div class="flex items-center gap-2 text-sm">
              <span
                :class="objective.done ? 'i-carbon:checkmark-filled text-green-600 dark:text-green-400' : 'i-carbon:circle-dash opacity-60'"
                :aria-label="objective.done ? t('components.multiExp.Modal.done') : t('components.multiExp.Modal.todo')"
                role="img"
              />
              <span class="flex-1">{{ objectiveLabel(objective) }}</span>
              <span class="tabular-nums opacity-75"><UiNum :value="objective.current" /> / <UiNum :value="objective.target" /></span>
            </div>
            <UiProgressBar v-if="!objective.done && objective.target > 1" :value="objective.current" :max="objective.target" thin />
          </li>
        </ul>
      </section>
    </div>
  </UiModal>
  <ShlagemonSelectModal
    v-model="showPicker"
    :title="t('components.multiExp.Modal.pickerTitle', { count: store.members.length, slots: store.slots })"
    :selected-ids="memberIds"
    :disabled-ids="disabledIds"
    :hidden-ids="hiddenIds"
    :all-hidden-message="t('components.multiExp.Modal.allHidden')"
    :close-on-select="false"
    show-lineage
    @select="onPick"
  >
    <template #header>
      <div class="flex flex-wrap items-center gap-1.5 text-xs">
        <button type="button" class="hide-chip" :class="{ 'is-on': hideMaxLevel }" :aria-pressed="hideMaxLevel" @click="hideMaxLevel = !hideMaxLevel">
          <span :class="hideMaxLevel ? 'i-carbon:view-off' : 'i-carbon:view'" aria-hidden="true" />
          {{ t('components.multiExp.Modal.hideMaxLevel', { n: levelCap }) }}
          <span class="tabular-nums opacity-70">{{ maxLevelIds.length }}</span>
        </button>
        <button type="button" class="hide-chip" :class="{ 'is-on': hideMaxRarity }" :aria-pressed="hideMaxRarity" @click="hideMaxRarity = !hideMaxRarity">
          <span :class="hideMaxRarity ? 'i-carbon:view-off' : 'i-carbon:view'" aria-hidden="true" />
          {{ t('components.multiExp.Modal.hideMaxRarity', { n: rarityCap }) }}
          <span class="tabular-nums opacity-70">{{ maxRarityIds.length }}</span>
        </button>
        <span v-if="hiddenIds.length" class="ml-auto opacity-70">{{ t('components.multiExp.Modal.hiddenCount', { count: hiddenIds.length }) }}</span>
      </div>
    </template>
  </ShlagemonSelectModal>
</template>

<style scoped>
/*
 * La liste prend la place restante sans que ses lignes comptent dans la hauteur
 * de la section : sur un petit écran, c'est la modale qui défile, au lieu que les
 * boutons débordent par-dessus les objectifs.
 */
.member-list {
  contain: size;
}
.hide-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  border: 1px solid rgb(148 163 184);
  border-radius: 999px;
  padding: 0.15rem 0.6rem;
  font-weight: 600;
  background: transparent;
}
.hide-chip.is-on {
  border-color: rgb(14 165 233);
  background: rgb(14 165 233 / 0.15);
}
.clean {
  border: 1px solid rgb(180 83 9 / 0.4);
  background: rgb(217 119 6 / 0.1);
}
.rule {
  border-left: 3px solid rgb(14 165 233);
  padding-left: 0.5rem;
}
.row-low > button > span:nth-child(1),
.row-low > button > span:nth-child(3) {
  opacity: 0.55;
  filter: grayscale(1);
}
.status-gains {
  color: rgb(4 120 87);
}
.status-principal {
  color: rgb(2 132 199);
}
.status-exhausted {
  color: rgb(185 28 28);
}
.status-tooLow {
  color: rgb(180 83 9);
}
.status-locked,
.status-maxed,
.status-frozen {
  color: rgb(107 114 128);
}
.dark .status-gains {
  color: rgb(110 231 183);
}
.dark .status-principal {
  color: rgb(125 211 252);
}
.dark .status-exhausted {
  color: rgb(252 165 165);
}
.dark .status-tooLow {
  color: rgb(252 211 77);
}
.legend-pill {
  display: inline-flex;
  min-width: 3.25rem;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  height: 1.25rem;
  border-radius: 999px;
  padding: 0 0.4rem;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1;
}
.pill-missing {
  background: rgb(217 119 6 / 0.16);
  color: rgb(180 83 9);
}
.pill-complete {
  background: rgb(5 150 105 / 0.16);
  color: rgb(4 120 87);
}
.pill-new {
  background: rgb(5 150 105);
  color: #fff;
}
.pill-owned {
  border: 1px dashed rgb(107 114 128);
  color: rgb(75 85 99);
}
.dark .pill-missing {
  background: rgb(217 119 6 / 0.25);
  color: rgb(252 211 77);
}
.dark .pill-complete {
  background: rgb(5 150 105 / 0.25);
  color: rgb(110 231 183);
}
.dark .pill-new {
  background: rgb(16 185 129);
  color: rgb(2 44 34);
}
.dark .pill-owned {
  border-color: rgb(156 163 175);
  color: rgb(209 213 219);
}
</style>
