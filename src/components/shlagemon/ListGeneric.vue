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
  /** Pastilles de lignée/évolution sur chaque carte (sélecteur du Multi-EXP). */
  showLineage?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showCheckbox: false,
  disabledIds: () => [],
  highlightIds: () => [],
  activeId: null,
  locked: undefined,
  externalControls: false,
  showLineage: false,
})

const emit = defineEmits<{
  /** Emitted when a Shlagémon is selected (clicked). */
  (e: 'select', mon: DexShlagemon): void
  /** Emitted when a Shlagémon is activated. */
  (e: 'activate', mon: DexShlagemon): void
}>()

const { t, locale } = useI18n()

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

/** Retire accents et casse : « Évoli » se trouve en tapant « evo ». */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/**
 * Index de recherche : nom affiché + nom normalisé, calculés une seule fois par
 * espèce (et par langue) au lieu de `t()` à chaque frappe et à chaque comparaison de tri.
 */
let nameIndex = new Map<string, { label: string, norm: string }>()
watch(() => locale?.value, () => {
  nameIndex = new Map()
}, { flush: 'sync' })
function nameOf(mon: DexShlagemon) {
  const key = mon.base.id
  let entry = nameIndex.get(key)
  if (!entry) {
    const label = t(mon.base.name)
    entry = {
      label,
      norm: normalize(label),
    }
    nameIndex.set(key, entry)
  }
  return entry
}

/**
 * Requête de recherche : la saisie reste instantanée dans le champ, mais le
 * filtrage de la liste attend une courte pause de frappe. Effacer est immédiat.
 */
const SEARCH_DELAY_MS = 150
const rawQuery = computed(() => normalize(filter.search.trim()))
const delayedQuery = refDebounced(rawQuery, SEARCH_DELAY_MS)
const query = computed(() => rawQuery.value ? delayedQuery.value : '')

/**
 * Liste triée et groupée (actif, puis nouveaux/surlignés, puis le reste).
 * Ne dépend pas de la recherche : taper ne relance donc jamais le tri.
 */
const sortedMons = computed(() => {
  void locale?.value
  const sorted: DexShlagemon[] = [...dex.shlagemons]
  switch (filter.sortBy) {
    case 'level':
      sorted.sort((a, b) => a.lvl - b.lvl)
      break
    case 'rarity':
      sorted.sort((a, b) => a.rarity - b.rarity)
      break
    case 'legendary':
      sorted.sort((a, b) => Number(a.base.speciality === 'legendary') - Number(b.base.speciality === 'legendary'))
      break
    case 'shiny':
      sorted.sort((a, b) => Number(a.isShiny) - Number(b.isShiny))
      break
    case 'item':
      sorted.sort((a, b) => Number(hasItemOrMultiExp(a)) - Number(hasItemOrMultiExp(b)))
      break
    case 'attack':
      sorted.sort((a, b) => a.attack - b.attack)
      break
    case 'defense':
      sorted.sort((a, b) => a.defense - b.defense)
      break
    case 'count':
      sorted.sort((a, b) => a.captureCount - b.captureCount)
      break
    case 'date':
      sorted.sort((a, b) => new Date(a.captureDate).getTime() - new Date(b.captureDate).getTime())
      break
    case 'name':
      sorted.sort((a, b) => nameOf(a).label.localeCompare(nameOf(b).label))
      break
    case 'type':
      sorted.sort((a, b) => (a.base.types[0]?.name || '').localeCompare(b.base.types[0]?.name || ''))
      break
    case 'evolution':
      sorted.sort((a, b) => evolutionDistance(a) - evolutionDistance(b))
      break
    case 'lineage':
      sorted.sort((a, b) => lineageRank(a) - lineageRank(b))
      break
  }
  if (!filter.sortAsc)
    sorted.reverse()

  const activeId = props.activeId
  const highlightSet = new Set(props.highlightIds)

  const active: DexShlagemon[] = []
  const highlights: DexShlagemon[] = []
  const others: DexShlagemon[] = []

  for (const mon of sorted) {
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

/** Liste filtrée par la recherche (l'ordre du tri est conservé). */
const displayedMons = computed(() => {
  const q = query.value
  if (!q)
    return sortedMons.value
  return sortedMons.value.filter(mon => nameOf(mon).norm.includes(q))
})

/**
 * Rendu progressif : seules les premières cartes sont montées, la suite arrive
 * en défilant. Monter des centaines de cartes d'un coup (images, types,
 * mises en page) est ce qui gelait l'écran à chaque frappe.
 */
const RENDER_STEP = 40
const renderLimit = ref(RENDER_STEP)
const visibleMons = computed(() => displayedMons.value.slice(0, renderLimit.value))
const hasMore = computed(() => renderLimit.value < displayedMons.value.length)
const sentinel = ref<HTMLElement | null>(null)
const { pause: pauseSentinel, resume: resumeSentinel } = useIntersectionObserver(
  sentinel,
  ([entry]) => {
    if (!entry?.isIntersecting)
      return
    renderLimit.value += RENDER_STEP
    // Ré-observe après le rendu : si la sentinelle est encore visible, on continue.
    pauseSentinel()
    nextTick(resumeSentinel)
  },
  { rootMargin: '300px' },
)
// Nouvelle recherche ou nouveau tri : on repart du haut de la liste.
watch([
  query,
  () => filter.sortBy,
  () => filter.sortAsc,
], () => {
  renderLimit.value = RENDER_STEP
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
          <button
            v-tooltip="filter.view === 'grid' ? t('components.shlagemon.ListGeneric.viewList') : t('components.shlagemon.ListGeneric.viewGrid')"
            type="button"
            class="ml-auto h-8 w-8 flex shrink-0 items-center justify-center border border-slate-400 rounded-lg bg-white text-base text-slate-700 transition-colors dark:border-slate-600 dark:bg-slate-800 hover:bg-slate-100 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-700"
            :aria-label="filter.view === 'grid' ? t('components.shlagemon.ListGeneric.viewList') : t('components.shlagemon.ListGeneric.viewGrid')"
            @click="filter.view = filter.view === 'grid' ? 'list' : 'grid'"
          >
            <div :class="filter.view === 'grid' ? 'i-carbon-list' : 'i-carbon-grid'" aria-hidden="true" />
          </button>
          <span
            v-tooltip="t('components.shlagemon.ListGeneric.missingHint')"
            class="select-none text-xs font-mono opacity-70"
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
              v-tooltip="filter.sortAsc ? t('components.ui.SortControls.ascending') : t('components.ui.SortControls.descending')"
              type="button"
              class="h-11 w-11 flex shrink-0 items-center justify-center border-2 border-slate-400 rounded-lg bg-white text-lg text-slate-700 transition-colors dark:border-slate-600 dark:bg-slate-800 hover:bg-slate-100 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-700"
              :aria-label="filter.sortAsc ? t('components.ui.SortControls.ascending') : t('components.ui.SortControls.descending')"
              @click="filter.sortAsc = !filter.sortAsc"
            >
              <div :class="filter.sortAsc ? 'i-carbon-sort-ascending' : 'i-carbon-sort-descending'" aria-hidden="true" />
            </button>
            <button
              v-tooltip="filter.view === 'grid' ? t('components.shlagemon.ListGeneric.viewList') : t('components.shlagemon.ListGeneric.viewGrid')"
              type="button"
              class="h-11 w-11 flex shrink-0 items-center justify-center border-2 border-slate-400 rounded-lg bg-white text-lg text-slate-700 transition-colors dark:border-slate-600 dark:bg-slate-800 hover:bg-slate-100 dark:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-700"
              :aria-label="filter.view === 'grid' ? t('components.shlagemon.ListGeneric.viewList') : t('components.shlagemon.ListGeneric.viewGrid')"
              @click="filter.view = filter.view === 'grid' ? 'list' : 'grid'"
            >
              <div :class="filter.view === 'grid' ? 'i-carbon-list' : 'i-carbon-grid'" aria-hidden="true" />
            </button>
          </template>
          <slot name="header-extra" />
        </div>
      </div>
    </template>

    <template #content>
      <div class="grid gap-1" :class="filter.view === 'grid' ? 'grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-1.5' : 'grid-cols-1'">
        <slot name="content-top" />
        <div v-if="isLegendaryBattle" class="col-span-full">
          <UiInfo color="warning">
            <span class="flex items-center gap-2">
              <span class="i-lucide:swords text-base" />
              <span>{{ t('stores.shlagedex.legendarySwitchLocked') }}</span>
            </span>
          </UiInfo>
        </div>
        <ShlagemonListItem
          v-for="mon in visibleMons"
          :key="mon.id"
          :mon="mon"
          :is-active="isActive(mon)"
          :is-highlighted="isHighlighted(mon)"
          :disabled="props.disabledIds.includes(mon.id)"
          :locked="isLocked"
          :item="mon.heldItemId ? items[mon.heldItemId] : null"
          :show-checkbox="props.showCheckbox"
          :show-lineage="props.showLineage"
          :layout="filter.view"
          :sort-by="filter.sortBy"
          @click="() => handleSelect(mon)"
          @activate="() => handleActivate(mon)"
        />
      </div>
      <!-- Sentinelle : déclenche le rendu des cartes suivantes en défilant -->
      <div v-if="hasMore" ref="sentinel" class="h-px shrink-0" aria-hidden="true" />
      <!-- Aucun résultat : centré dans l'espace (la modale garde sa taille) -->
      <p
        v-if="!displayedMons.length"
        class="my-auto py-8 text-center text-sm opacity-70"
        role="status"
      >
        {{ t('components.shlagemon.ListGeneric.noResult') }}
      </p>
    </template>
  </LayoutScrollablePanel>
</template>
