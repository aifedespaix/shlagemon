<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { allItems } from '~/data/items'
import { allShlagemons } from '~/data/shlagemons'

interface Props {
  /** Display a checkbox next to each item. */
  showCheckbox?: boolean
  /** Disable items whose ids are in this list. */
  disabledIds?: readonly string[]
  /** Highlight the given ids regardless of search results. */
  highlightIds?: readonly string[]
  /** Mark this id as active. */
  activeId?: string | null
  /** Force the list into a locked state. */
  locked?: boolean
  /**
   * The parent shows the owned count (in a panel title bar): the header is
   * then a single row, search + sort type + direction icon button.
   */
  externalControls?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showCheckbox: false,
  disabledIds: () => [],
  highlightIds: () => [],
  activeId: null,
  locked: undefined,
  externalControls: false,
})

const emit = defineEmits<{
  /** Emitted when a Shlagémon is selected (clicked). */
  (e: 'select', mon: DexShlagemon): void
  /** Emitted when a Shlagémon is activated. */
  (e: 'activate', mon: DexShlagemon): void
}>()

const { t } = useI18n()

const filter = useDexFilterStore()
const multiExpStore = useMultiExpStore()

/** Objet équipé ou Multi-EXP actif : sert au tri « par objet équipé ». */
function hasItemOrMultiExp(mon: DexShlagemon) {
  return Boolean(mon.heldItemId) || (multiExpStore.unlocked && multiExpStore.isMember(mon.id))
}
const dex = useShlagedexStore()
const featureLock = useFeatureLockStore()
const laboratory = useLaboratoryStore()
const lineage = useLineageStore()

const baseLocked = computed(() => props.locked ?? featureLock.isShlagedexLocked)
const isLegendaryBattle = computed(() => laboratory.isLegendaryBattleActive)
const isLocked = computed(() => baseLocked.value || isLegendaryBattle.value)

const items = Object.fromEntries(allItems.map(i => [i.id, i])) as Record<string, typeof allItems[number]>
const panelRef = ref<{ scrollToTop: () => void } | null>(null)

const sortOptions = [
  {
    label: t('components.shlagemon.ListGeneric.sort.level'),
    value: 'level',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.rarity'),
    value: 'rarity',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.legendary'),
    value: 'legendary',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.shiny'),
    value: 'shiny',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.item'),
    value: 'item',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.name'),
    value: 'name',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.type'),
    value: 'type',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.attack'),
    value: 'attack',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.defense'),
    value: 'defense',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.count'),
    value: 'count',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.date'),
    value: 'date',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.evolution'),
    value: 'evolution',
  },
  {
    label: t('components.shlagemon.ListGeneric.sort.lineage'),
    value: 'lineage',
  },
] as const

const displayedMons = computed(() => {
  const query = filter.search.trim().toLowerCase()
  const filtered: DexShlagemon[] = []
  for (const mon of dex.shlagemons) {
    if (query && !t(mon.base.name).toLowerCase().includes(query))
      continue
    filtered.push(mon)
  }
  switch (filter.sortBy) {
    case 'level':
      filtered.sort((a, b) => a.lvl - b.lvl)
      break
    case 'rarity':
      filtered.sort((a, b) => a.rarity - b.rarity)
      break
    case 'legendary':
      filtered.sort((a, b) => Number(a.base.speciality === 'legendary') - Number(b.base.speciality === 'legendary'))
      break
    case 'shiny':
      filtered.sort((a, b) => Number(a.isShiny) - Number(b.isShiny))
      break
    case 'item':
      filtered.sort((a, b) => Number(hasItemOrMultiExp(a)) - Number(hasItemOrMultiExp(b)))
      break
    case 'attack':
      filtered.sort((a, b) => a.attack - b.attack)
      break
    case 'defense':
      filtered.sort((a, b) => a.defense - b.defense)
      break
    case 'count':
      filtered.sort((a, b) => a.captureCount - b.captureCount)
      break
    case 'date':
      filtered.sort((a, b) => new Date(a.captureDate).getTime() - new Date(b.captureDate).getTime())
      break
    case 'name':
      filtered.sort((a, b) => t(a.base.name).localeCompare(t(b.base.name)))
      break
    case 'type':
      filtered.sort((a, b) => (a.base.types[0]?.name || '').localeCompare(b.base.types[0]?.name || ''))
      break
    case 'evolution':
      filtered.sort((a, b) => evolutionDistance(a) - evolutionDistance(b))
      break
    case 'lineage':
      filtered.sort((a, b) => lineageRank(a) - lineageRank(b))
      break
  }
  if (!filter.sortAsc)
    filtered.reverse()

  const activeId = props.activeId
  const highlightSet = new Set(props.highlightIds)

  const active: DexShlagemon[] = []
  const highlights: DexShlagemon[] = []
  const others: DexShlagemon[] = []

  for (const mon of filtered) {
    if (activeId && mon.id === activeId) {
      active.push(mon)
    }
    else if (highlightSet.has(mon.id) || mon.isNew) {
      highlights.push(mon)
    }
    else {
      others.push(mon)
    }
  }

  return [
    ...active,
    ...highlights,
    ...others,
  ]
})

/** Espèce seule : -1 ; lignée complète : 0 ; sinon le nombre de formes manquantes. */
function lineageRank(mon: DexShlagemon): number {
  const s = lineage.statusOf(mon.base.id)
  return s.single
    ? -1
    : s.missing.length
}

function evolutionDistance(mon: DexShlagemon): number {
  const evo = mon.base.evolution
  if (!evo)
    return Number.POSITIVE_INFINITY
  if (!mon.allowEvolution)
    return Number.POSITIVE_INFINITY
  if (evo.condition.type === 'item')
    return -2000
  if (evo.condition.type === 'lvl') {
    const diff = Math.abs(evo.condition.value - mon.lvl)
    if (mon.lvl >= evo.condition.value)
      return diff - 1000
    return diff
  }
  return Number.POSITIVE_INFINITY
}

function handleSelect(mon: DexShlagemon) {
  if (props.disabledIds.includes(mon.id))
    return
  emit('select', mon)
}

function handleActivate(mon: DexShlagemon) {
  if (isLocked.value)
    return
  emit('activate', mon)
}

function isActive(mon: DexShlagemon) {
  return props.activeId === mon.id
}

function isHighlighted(mon: DexShlagemon) {
  return props.highlightIds.includes(mon.id) || Boolean(mon.isNew)
}

watch(
  () => props.activeId,
  () => {
    nextTick(() => panelRef.value?.scrollToTop())
  },
)
</script>

<template>
  <LayoutScrollablePanel ref="panelRef">
    <template #header>
      <div class="sticky top-0 z-40 w-full flex flex-col gap-1 bg-white/70 pt-1 backdrop-blur-lg dark:bg-gray-900/70">
        <div v-if="!props.externalControls" class="flex items-center gap-1">
          <UiSortControls
            v-model:sort-by="filter.sortBy"
            v-model:sort-asc="filter.sortAsc"
            :options="sortOptions"
          />
          <span
            class="ml-auto select-none text-xs font-mono opacity-70"
            :title="t('components.shlagemon.ListGeneric.missingHint')"
            @contextmenu.prevent="useDexMissingModalStore().open()"
          >
            {{ dex.shlagemons.length }} / {{ allShlagemons.length }}
          </span>
        </div>
        <div class="min-w-0 flex flex-wrap items-center gap-1" :class="{ 'sm:flex-nowrap': !props.externalControls }">
          <!-- Recherche seule sur sa ligne ; les autres contrôles passent dessous (Shlagédex) -->
          <div class="min-w-0 w-full" :class="{ 'sm:w-auto sm:flex-1': !props.externalControls }">
            <UiSearchInput
              v-model="filter.search"
              :is-compact="!props.externalControls"
              :placeholder="t('components.shlagemon.ListGeneric.search')"
            />
          </div>
          <template v-if="props.externalControls">
            <div class="min-w-0 flex-1">
              <UiSelectOption
                v-model="filter.sortBy"
                :is-compact="false"
                dense
                :options="sortOptions"
                :aria-label="t('components.shlagemon.ListGeneric.sortBy')"
              />
            </div>
            <button
              type="button"
              class="h-11 w-11 flex shrink-0 items-center justify-center border-2 border-slate-400 rounded-lg bg-white text-lg text-slate-700 transition-colors dark:border-slate-600 dark:bg-slate-800 hover:bg-slate-100 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-700"
              :title="filter.sortAsc ? t('components.ui.SortControls.ascending') : t('components.ui.SortControls.descending')"
              :aria-label="filter.sortAsc ? t('components.ui.SortControls.ascending') : t('components.ui.SortControls.descending')"
              @click="filter.sortAsc = !filter.sortAsc"
            >
              <div :class="filter.sortAsc ? 'i-carbon-sort-ascending' : 'i-carbon-sort-descending'" aria-hidden="true" />
            </button>
          </template>
          <slot name="header-extra" />
        </div>
      </div>
    </template>

    <template #content>
      <TransitionGroup name="fade-list" tag="div" class="grid grid-cols-1 gap-1">
        <slot name="content-top" />
        <div v-if="isLegendaryBattle" class="col-span-1">
          <UiInfo color="warning">
            <span class="flex items-center gap-2">
              <span class="i-lucide:swords text-base" />
              <span>{{ t('stores.shlagedex.legendarySwitchLocked') }}</span>
            </span>
          </UiInfo>
        </div>
        <ShlagemonListItem
          v-for="mon in displayedMons"
          :key="mon.id"
          :mon="mon"
          :is-active="isActive(mon)"
          :is-highlighted="isHighlighted(mon)"
          :disabled="props.disabledIds.includes(mon.id)"
          :locked="isLocked"
          :item="mon.heldItemId ? items[mon.heldItemId] : null"
          :show-checkbox="props.showCheckbox"
          @click="() => handleSelect(mon)"
          @activate="() => handleActivate(mon)"
        />
      </TransitionGroup>
    </template>
  </LayoutScrollablePanel>
</template>

<style scoped>
:deep(.fade-list-move) {
  transition: transform 0.22s cubic-bezier(0.2, 0.7, 0.2, 1);
}

:deep(.fade-list-enter-active),
:deep(.fade-list-leave-active) {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}
:deep(.fade-list-enter-from),
:deep(.fade-list-leave-to) {
  opacity: 0;
  transform: translateY(12px) scale(0.98);
}

:deep(.fade-list-leave-active) {
  position: absolute;
  width: 100%;
}
</style>
