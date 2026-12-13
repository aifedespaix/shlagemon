<script setup lang="ts">
import type { AchievementCategory } from '~/utils/achievementMeta'
import { toast } from '~/modules/toast'
import { achievementCategories, achievementMeta, achievementReward } from '~/utils/achievementMeta'
import { achievementCategoryStyle } from '~/utils/achievementStyle'

/**
 * Carnet des succès : récap « À récupérer » en tête, puis un bloc repliable par
 * catégorie (anneau de progression, bouton « Récupérer n »).
 */
const store = useAchievementsStore()
const filter = useAchievementsFilterStore()
const { t } = useI18n()
const { translate } = useTranslate()

const openedId = ref<string | null>(null)
const folds = ref<Partial<Record<AchievementCategory, boolean>>>({})
const showFilters = ref(false)

type Row = Achievement & { achieved: boolean, unlockedAt: number | null }
const rows = computed(() => store.list.map((a: Row) => ({
  ...a,
  meta: achievementMeta(a.id) ?? { category: 'misc' as const, difficulty: 1 as const },
})))

function claimable(id: string) {
  return store.claimableList.some(a => a.id === id)
}

const statusOptions = computed(() => [
  {
    value: 'all',
    label: t('components.panel.Achievements.all'),
  },
  { value: 'claim', label: `${t('components.panel.Achievements.claim')}${store.claimableList.length
    ? ` (${store.claimableList.length})`
    : ''}` },
  {
    value: 'unlocked',
    label: t('components.panel.Achievements.unlocked'),
  },
  {
    value: 'locked',
    label: t('components.panel.Achievements.locked'),
  },
] as const)

const sortOptions = computed(() => [
  {
    label: t('components.panel.Achievements.sort.difficulty'),
    value: 'difficulty',
  },
  {
    label: t('components.panel.Achievements.sort.name'),
    value: 'name',
  },
  {
    label: t('components.panel.Achievements.sort.date'),
    value: 'date',
  },
  {
    label: t('components.panel.Achievements.sort.progress'),
    value: 'progress',
  },
])

const tierLabels = computed(() => [1, 2, 3, 4].map(n => ({
  n,
  label: t(`components.panel.Achievements.tier.${n}`),
})))

function ratio(id: string) {
  const p = store.getProgress(id)
  return p
    ? p.value / p.max
    : 0
}

const filtered = computed(() => {
  const q = filter.search.trim().toLowerCase()
  const list = rows.value.filter((a) => {
    if (filter.status === 'claim' && !claimable(a.id))
      return false
    if (filter.status === 'unlocked' && !a.achieved)
      return false
    if (filter.status === 'locked' && a.achieved)
      return false
    if (filter.categories.length && !filter.categories.includes(a.meta.category))
      return false
    if (filter.tiers.length && !filter.tiers.includes(a.meta.difficulty))
      return false
    if (q) {
      const text = `${translate(a.title, a.titleParams)} ${translate(a.description, a.descriptionParams)}`.toLowerCase()
      if (!text.includes(q))
        return false
    }
    return true
  })
  list.sort((a, b) => {
    switch (filter.sortBy) {
      case 'name':
        return translate(a.title, a.titleParams).localeCompare(translate(b.title, b.titleParams))
      case 'date':
        return (a.unlockedAt || 0) - (b.unlockedAt || 0)
      case 'progress':
        return (a.achieved
          ? 1
          : ratio(a.id)) - (b.achieved
          ? 1
          : ratio(b.id))
      default:
        return a.meta.difficulty - b.meta.difficulty
    }
  })
  if (!filter.sortAsc)
    list.reverse()
  return list
})

const todo = computed(() =>
  filter.status === 'claim'
    ? []
    : filtered.value.filter(a => claimable(a.id)),
)
const todoBoxes = computed(() => todo.value.reduce((n, a) => n + (store.claimableList.some(c => c.id === a.id)
  ? rewardCount(a.id)
  : 0), 0))

function rewardCount(id: string) {
  return achievementReward(id)?.count ?? 0
}

const groups = computed(() => achievementCategories
  .map((cat) => {
    const all = rows.value.filter(a => a.meta.category === cat)
    const items = filtered.value.filter(a => a.meta.category === cat)
    const done = all.filter(a => a.achieved).length
    const boxes = items.filter(a => claimable(a.id)).reduce((n, a) => n + rewardCount(a.id), 0)
    return {
      cat,
      items,
      total: all.length,
      done,
      boxes,
    }
  })
  .filter(g => g.items.length))

const activeFilters = computed(() => filter.categories.length + filter.tiers.length)
const searching = computed(() => !!filter.search.trim() || activeFilters.value > 0 || filter.status !== 'all')

function isOpen(cat: AchievementCategory) {
  const v = folds.value[cat]
  return v === undefined
    ? searching.value
    : v
}
function toggleFold(cat: AchievementCategory) {
  folds.value[cat] = !isOpen(cat)
}
function toggleItem(id: string) {
  openedId.value = openedId.value === id
    ? null
    : id
}

function notify(n: number) {
  if (n > 0)
    toast.success(t('components.panel.Achievements.claimed', { n }, n), { category: 'achievement', level: 0, pop: true })
}
function claimOne(id: string) {
  notify(store.claim(id))
}
function claimMany(ids: string[]) {
  notify(store.claimAll(ids))
}

const percent = computed(() => rows.value.length
  ? Math.round(store.unlockedList.length / rows.value.length * 100)
  : 0)
const tierBars = computed(() => [1, 2, 3, 4].map((d) => {
  const all = rows.value.filter(a => a.meta.difficulty === d)
  const done = all.filter(a => a.achieved).length
  return {
    d,
    total: all.length,
    pct: all.length
      ? Math.round(done / all.length * 100)
      : 0,
  }
}))

onMounted(() => store.markAllSeen())
watch(() => store.unlockedList.length, store.markAllSeen)
</script>

<template>
  <LayoutScrollablePanel>
    <template #header>
      <div class="w-full flex flex-col gap-2 p-2">
        <div class="flex items-baseline gap-2">
          <span class="text-xl font-extrabold leading-none">{{ store.unlockedList.length }}</span>
          <span class="text-xs text-slate-500 dark:text-slate-400">{{ t('components.panel.Achievements.total', { n: rows.length }) }}</span>
          <span class="ml-auto text-xs text-slate-500 dark:text-slate-400">{{ percent }} %</span>
        </div>
        <div class="flex gap-0.5" aria-hidden="true">
          <div
            v-for="b in tierBars"
            :key="b.d"
            class="h-1.5 overflow-hidden rounded-full"
            :style="{ flex: b.total, background: `color-mix(in srgb, var(--ach-t${b.d}) 22%, transparent)` }"
          >
            <div class="h-full" :style="{ width: `${b.pct}%`, background: `var(--ach-t${b.d})` }" />
          </div>
        </div>

        <UiButton
          v-if="store.claimableBoxCount > 0"
          variant="plain"
          tone="ok"
          size="sm"
          block
          @click="claimMany(store.claimableList.map(a => a.id))"
        >
          <div class="i-carbon-gift" />
          {{ t('components.panel.Achievements.claimAll', { n: store.claimableBoxCount }, store.claimableBoxCount) }}
        </UiButton>

        <div class="flex gap-1">
          <UiSearchInput
            v-model="filter.search"
            class="min-w-22 flex-1"
            :placeholder="t('components.panel.Achievements.search')"
          />
          <UiSortControls
            v-model:sort-by="filter.sortBy"
            v-model:sort-asc="filter.sortAsc"
            :options="sortOptions"
          />
        </div>

        <div class="grid grid-cols-4 gap-1" role="tablist">
          <button
            v-for="o in statusOptions"
            :key="o.value"
            type="button"
            role="tab"
            :aria-selected="filter.status === o.value"
            class="truncate border rounded-md px-1 py-1 text-[11px]"
            :class="filter.status === o.value
              ? 'bg-slate-800 text-white border-slate-800 font-bold dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
              : 'border-slate-300 dark:border-slate-600'"
            @click="filter.status = o.value"
          >
            {{ o.label }}
          </button>
        </div>

        <button
          type="button"
          class="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400"
          :aria-expanded="showFilters || activeFilters > 0"
          @click="showFilters = !showFilters"
        >
          <div class="i-carbon-filter" />
          {{ t('components.panel.Achievements.filters') }}<template v-if="activeFilters">
            · {{ activeFilters }}
          </template>
          <div class="i-carbon-chevron-down ml-auto transition-transform" :class="showFilters || activeFilters ? 'rotate-180' : ''" />
        </button>
        <template v-if="showFilters || activeFilters">
          <div class="flex justify-between">
            <button
              v-for="c in achievementCategories"
              :key="c"
              v-tooltip="t(`components.panel.Achievements.category.${c}`)"
              type="button"
              class="h-8 w-8 flex items-center justify-center border-2 rounded-full text-base"
              :class="[filter.categories.length && !filter.categories.includes(c) ? 'opacity-50' : '']"
              :style="filter.categories.includes(c)
                ? { color: achievementCategoryStyle[c].color, borderColor: achievementCategoryStyle[c].color, background: `color-mix(in srgb, ${achievementCategoryStyle[c].color} 16%, transparent)` }
                : { color: 'rgb(100 116 139)', borderColor: 'rgb(148 163 184 / 0.5)' }"
              :aria-pressed="filter.categories.includes(c)"
              :aria-label="t(`components.panel.Achievements.category.${c}`)"
              @click="filter.toggleCategory(c)"
            >
              <div :class="achievementCategoryStyle[c].icon" />
            </button>
          </div>
          <div class="flex flex-wrap items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
            <span>{{ t('components.panel.Achievements.tierLabel') }}</span>
            <button
              v-for="tl in tierLabels"
              :key="tl.n"
              type="button"
              class="flex items-center gap-1 border rounded px-1.5 py-0.5"
              :class="filter.tiers.includes(tl.n) ? 'font-bold text-slate-800 dark:text-slate-100' : ''"
              :style="{ borderColor: filter.tiers.includes(tl.n) ? `var(--ach-t${tl.n})` : 'rgb(148 163 184 / 0.5)' }"
              :aria-pressed="filter.tiers.includes(tl.n)"
              @click="filter.toggleTier(tl.n)"
            >
              <span class="h-2 w-2 rounded-sm" :style="{ background: `var(--ach-t${tl.n})` }" />
              {{ tl.label }}
            </button>
          </div>
        </template>
      </div>
    </template>

    <template #content>
      <div v-if="!groups.length" class="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
        {{ t('components.panel.Achievements.empty') }}
      </div>

      <section
        v-if="todo.length"
        class="mb-2 border border-slate-800 rounded-lg dark:border-slate-200"
        :aria-label="t('components.panel.Achievements.todo')"
      >
        <header class="flex items-center gap-2 px-2 py-1.5 text-sm font-extrabold">
          <div class="i-carbon-gift" />
          {{ t('components.panel.Achievements.todo') }}
          <UiButton class="ml-auto" variant="plain" tone="ok" size="xs" @click="claimMany(todo.map(a => a.id))">
            {{ t('components.panel.Achievements.todoAll', { n: todoBoxes }) }}
          </UiButton>
        </header>
        <div class="px-1 pb-1">
          <AchievementItem
            v-for="a in todo"
            :key="`todo-${a.id}`"
            :achievement="a"
            :opened="openedId === `todo-${a.id}`"
            @toggle="toggleItem(`todo-${a.id}`)"
            @claim="claimOne(a.id)"
          />
        </div>
      </section>

      <section
        v-for="g in groups"
        :key="g.cat"
        class="mb-1.5 border border-slate-200 rounded-lg dark:border-slate-700"
      >
        <header
          class="flex cursor-pointer items-center gap-2 px-2 py-1.5"
          role="button"
          :aria-expanded="isOpen(g.cat)"
          @click="toggleFold(g.cat)"
        >
          <div
            class="ach-ring h-8.5 w-8.5 text-base"
            :style="{ '--cc': achievementCategoryStyle[g.cat].color, '--p': Math.round(g.done / g.total * 100) }"
          >
            <div :class="achievementCategoryStyle[g.cat].icon" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-sm font-bold leading-tight">
              {{ t(`components.panel.Achievements.category.${g.cat}`) }}
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400">
              {{ g.done }} / {{ g.total }} · {{ Math.round(g.done / g.total * 100) }} %
            </div>
          </div>
          <UiButton
            v-if="g.boxes"
            variant="plain"
            tone="ok"
            size="xs"
            @click.stop="claimMany(g.items.filter(a => claimable(a.id)).map(a => a.id))"
          >
            {{ t('components.panel.Achievements.claimN', { n: g.boxes }) }}
          </UiButton>
          <div class="i-carbon-chevron-down flex-none text-slate-500 transition-transform" :class="isOpen(g.cat) ? 'rotate-180' : ''" />
        </header>
        <div v-if="isOpen(g.cat)" class="border-t border-slate-200 px-1 py-0.5 dark:border-slate-700">
          <AchievementItem
            v-for="a in g.items"
            :key="a.id"
            :achievement="a"
            :opened="openedId === a.id"
            @toggle="toggleItem(a.id)"
            @claim="claimOne(a.id)"
          />
        </div>
      </section>
    </template>
  </LayoutScrollablePanel>
</template>
