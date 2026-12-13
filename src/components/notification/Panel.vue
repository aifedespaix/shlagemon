<script setup lang="ts">
import type { NotificationCategory, NotificationEntry, NotificationLevel } from '~/type/notification'
import { NOTIFICATION_CATEGORIES, NOTIFICATION_LEVELS } from '~/type/notification'
import { CATEGORY_META, filterEntries, groupByDay } from '~/utils/notifications'

/**
 * Content of the notification journal (desktop panel and mobile sheet):
 * one toolbar line (search, filters, sort, pop-ups, clear); search and the
 * importance (stars) / category (round icons) filters unfold below it, and
 * active filters stay visible as removable chips. Then the lines grouped by day.
 */
const { t } = useI18n()
const store = useNotificationsStore()
const { dayTitle } = useNotificationTime()

const query = ref('')
const level = ref<NotificationLevel | null>(null)
const category = ref<NotificationCategory | null>(null)
const showSettings = ref(false)

const filtered = computed(() => filterEntries(store.entries, {
  level: level.value,
  category: category.value,
  query: query.value,
}))
const groups = computed(() => groupByDay(filtered.value, store.sortAscending))

function toggleLevel(value: NotificationLevel) {
  level.value = level.value === value
    ? null
    : value
}
function toggleCategory(value: NotificationCategory) {
  category.value = category.value === value
    ? null
    : value
}

const levelNames = computed(() => ({
  2: t('components.notification.Panel.levels.2'),
  1: t('components.notification.Panel.levels.1'),
  0: t('components.notification.Panel.levels.0'),
}))
function categoryName(c: NotificationCategory) {
  return t(`components.notification.Panel.categories.${c}`)
}
function hasUnread(c: NotificationCategory) {
  return store.entries.some(e => e.category === c && !e.read)
}
function run(entry: NotificationEntry) {
  store.runAction(entry)
}

const isFiltering = computed(() => level.value !== null || category.value !== null || !!query.value.trim())
const filterCount = computed(() => Number(level.value !== null) + Number(category.value !== null) + Number(!!query.value.trim()))

const searchInput = ref<HTMLInputElement | null>(null)
function toggleSection(section: 'search' | 'filters') {
  store.toolsSection = store.toolsSection === section
    ? null
    : section
  if (store.toolsSection === 'search')
    nextTick(() => searchInput.value?.focus())
}
function resetFilters() {
  level.value = null
  category.value = null
  query.value = ''
}

// "/" opens the search (desktop shortcut), unless the player is typing somewhere.
useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  if (e.key !== '/' || !store.panelVisible || e.ctrlKey || e.metaKey || e.altKey)
    return
  const el = e.target as HTMLElement | null
  if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)))
    return
  e.preventDefault()
  store.toolsSection = 'search'
  nextTick(() => searchInput.value?.focus())
})

// While the panel is open, what arrives is already seen.
watch(() => store.entries, () => {
  if (store.panelVisible)
    store.markAllRead()
}, { deep: false })
</script>

<template>
  <div class="min-h-0 w-full flex flex-1 flex-col text-gray-900 dark:text-gray-100">
    <div class="flex flex-col gap-1.5 px-2 pb-2">
      <!-- One compact line: search and filters unfold below. -->
      <div class="flex items-center gap-1.5">
        <button
          v-tooltip="t('components.notification.Panel.searchTool')"
          type="button"
          class="n-icon-btn relative"
          :class="{ 'is-on': store.toolsSection === 'search' }"
          :aria-label="t('components.notification.Panel.searchTool')"
          :aria-expanded="store.toolsSection === 'search'"
          @click="toggleSection('search')"
        >
          <span class="i-carbon-search" aria-hidden="true" />
          <span v-if="query.trim()" class="n-dot" aria-hidden="true" />
        </button>
        <button
          v-tooltip="t('components.notification.Panel.filtersTool')"
          type="button"
          class="n-icon-btn relative"
          :class="{ 'is-on': store.toolsSection === 'filters' }"
          :aria-label="t('components.notification.Panel.filtersTool')"
          :aria-expanded="store.toolsSection === 'filters'"
          @click="toggleSection('filters')"
        >
          <span class="i-carbon-filter" aria-hidden="true" />
          <span v-if="filterCount" class="n-count" aria-hidden="true">{{ filterCount }}</span>
        </button>
        <span class="min-w-0 flex-1 truncate text-xs text-gray-500 dark:text-gray-400">
          <template v-if="isFiltering">{{ t('components.notification.Panel.results', filtered.length) }}</template>
        </span>
        <button
          v-tooltip="store.sortAscending ? t('components.notification.Panel.sortOldest') : t('components.notification.Panel.sortNewest')"
          type="button"
          class="n-icon-btn"
          :aria-label="store.sortAscending ? t('components.notification.Panel.sortOldest') : t('components.notification.Panel.sortNewest')"
          @click="store.sortAscending = !store.sortAscending"
        >
          <span :class="store.sortAscending ? 'i-carbon-sort-ascending' : 'i-carbon-sort-descending'" aria-hidden="true" />
        </button>
        <button
          v-tooltip="t('components.notification.Panel.popups')"
          type="button"
          class="n-icon-btn"
          :class="{ 'is-on': showSettings }"
          :aria-label="t('components.notification.Panel.popups')"
          :aria-expanded="showSettings"
          @click="showSettings = !showSettings"
        >
          <span class="i-carbon-notification-off" aria-hidden="true" />
        </button>
        <button
          v-if="store.entries.length"
          v-tooltip="t('components.notification.Panel.clear')"
          type="button"
          class="n-icon-btn hover:!text-rose-500"
          :aria-label="t('components.notification.Panel.clear')"
          @click="store.clear()"
        >
          <span class="i-carbon-trash-can" aria-hidden="true" />
        </button>
      </div>

      <!-- Folded filters stay visible as removable chips. -->
      <div v-if="isFiltering && !store.toolsSection" class="flex flex-wrap items-center gap-1">
        <button v-if="query.trim()" type="button" class="n-chip" :aria-label="t('components.notification.Panel.removeFilter')" @click="query = ''">
          <span class="i-carbon-search" aria-hidden="true" />
          <span class="max-w-28 truncate">{{ query.trim() }}</span>
          <span class="i-carbon-close text-xs" aria-hidden="true" />
        </button>
        <button v-if="level !== null" type="button" class="n-chip" :aria-label="t('components.notification.Panel.removeFilter')" @click="level = null">
          <NotificationLevelStar :level="level" />
          {{ levelNames[level] }}
          <span class="i-carbon-close text-xs" aria-hidden="true" />
        </button>
        <button v-if="category" type="button" class="n-chip" :style="{ '--c': CATEGORY_META[category].color }" :aria-label="t('components.notification.Panel.removeFilter')" @click="category = null">
          <span class="h-2 w-2 rounded-full" :style="{ background: CATEGORY_META[category].color }" aria-hidden="true" />
          {{ categoryName(category) }}
          <span class="i-carbon-close text-xs" aria-hidden="true" />
        </button>
        <button v-if="filterCount > 1" type="button" class="px-1 text-xs text-gray-500 underline dark:text-gray-400" @click="resetFilters">
          {{ t('components.notification.Panel.reset') }}
        </button>
      </div>

      <div class="n-fold" :class="{ 'is-open': store.toolsSection === 'search' }">
        <div class="min-h-0 overflow-hidden">
          <label class="mt-0.5 flex items-center gap-1.5 border border-gray-200 rounded-lg bg-gray-50 px-2 dark:border-gray-700 dark:bg-gray-800 focus-within:ring-2 focus-within:ring-brand-400">
            <span class="i-carbon-search shrink-0 text-gray-400" aria-hidden="true" />
            <input
              ref="searchInput"
              v-model="query"
              type="search"
              class="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none"
              :tabindex="store.toolsSection === 'search' ? 0 : -1"
              :placeholder="t('components.notification.Panel.search')"
              :aria-label="t('components.notification.Panel.search')"
              @keydown.esc="store.toolsSection = null"
            >
          </label>
        </div>
      </div>

      <div class="n-fold" :class="{ 'is-open': store.toolsSection === 'filters' }">
        <div class="min-h-0 overflow-hidden">
          <div class="mt-0.5 flex items-center justify-between gap-2 md:gap-1">
            <!-- Importance: joined squares with a star each. -->
            <div class="inline-flex shrink-0 overflow-hidden border border-gray-200 rounded-md dark:border-gray-700" role="group" :aria-label="t('components.notification.Panel.levelGroup')">
              <button
                v-for="l in [...NOTIFICATION_LEVELS].reverse()"
                :key="l"
                v-tooltip="levelNames[l]"
                type="button"
                class="h-8 w-8 flex items-center justify-center border-r border-gray-200 transition-colors md:h-7 md:w-7 last:border-r-0 dark:border-gray-700"
                :class="level === l
                  ? (l === 2 ? 'bg-rose-600 text-white' : 'bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900')
                  : 'text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'"
                :tabindex="store.toolsSection === 'filters' ? 0 : -1"
                :aria-label="levelNames[l]"
                :aria-pressed="level === l"
                @click="toggleLevel(l)"
              >
                <NotificationLevelStar :level="l" />
              </button>
            </div>

            <!-- Categories: round colored icons. -->
            <div class="flex items-center gap-1 md:gap-0.5" role="group" :aria-label="t('components.notification.Panel.categoryGroup')">
              <button
                v-for="c in NOTIFICATION_CATEGORIES"
                :key="c"
                v-tooltip="categoryName(c) + (store.muted[c] ? ` · ${t('components.notification.Panel.mutedShort')}` : '')"
                type="button"
                class="n-cat-btn relative h-8 w-8 flex items-center justify-center rounded-full text-base transition-colors md:h-6 md:w-6 md:text-sm"
                :class="{ 'is-on': category === c, 'is-muted': store.muted[c] }"
                :style="{ '--c': CATEGORY_META[c].color }"
                :tabindex="store.toolsSection === 'filters' ? 0 : -1"
                :aria-label="categoryName(c)"
                :aria-pressed="category === c"
                @click="toggleCategory(c)"
              >
                <span :class="CATEGORY_META[c].icon" aria-hidden="true" />
                <span v-if="hasUnread(c) && category !== c" class="absolute h-2 w-2 rounded-full bg-rose-600 ring-2 ring-white -right-0.5 -top-0.5 dark:ring-gray-900" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="showSettings" class="border border-gray-200 rounded-lg bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800/60">
        <p class="mb-1 text-xs text-gray-500 dark:text-gray-400">
          {{ t('components.notification.Panel.popupsHint') }}
        </p>
        <label
          v-for="c in NOTIFICATION_CATEGORIES"
          :key="c"
          class="min-h-8 flex cursor-pointer items-center gap-2 rounded px-1 text-sm hover:bg-gray-100 dark:hover:bg-gray-700/60"
        >
          <input
            type="checkbox"
            class="h-4 w-4"
            :checked="!store.muted[c]"
            @change="store.setMuted(c, !($event.target as HTMLInputElement).checked)"
          >
          <span class="h-2 w-2 rounded-full" :style="{ background: CATEGORY_META[c].color }" aria-hidden="true" />
          {{ categoryName(c) }}
        </label>
      </div>
    </div>

    <div class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto px-1 pb-2" role="log" :aria-label="t('components.notification.Panel.title')">
      <p v-if="!filtered.length" class="px-3 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
        {{ isFiltering ? t('components.notification.Panel.emptyFiltered') : t('components.notification.Panel.empty') }}
      </p>
      <template v-else>
        <section v-if="groups.pinned.length">
          <h3 class="px-2 pb-0.5 pt-2 text-[11px] text-gray-500 tracking-wide uppercase dark:text-gray-400">
            {{ t('components.notification.Panel.pinnedTitle') }}
          </h3>
          <ul class="flex flex-col gap-0.5">
            <NotificationRow
              v-for="e in groups.pinned"
              :key="e.id"
              :entry="e"
              :fresh="store.freshId === e.id"
              @action="run(e)"
              @pin="store.togglePinned(e.id)"
              @remove="store.remove(e.id)"
            />
          </ul>
        </section>
        <section v-for="g in groups.days" :key="g.day">
          <h3 class="px-2 pb-0.5 pt-2 text-[11px] text-gray-500 tracking-wide uppercase dark:text-gray-400">
            {{ dayTitle(g.day) }}
          </h3>
          <ul class="flex flex-col gap-0.5">
            <NotificationRow
              v-for="e in g.entries"
              :key="e.id"
              :entry="e"
              :fresh="store.freshId === e.id"
              @action="run(e)"
              @pin="store.togglePinned(e.id)"
              @remove="store.remove(e.id)"
            />
          </ul>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.n-icon-btn {
  display: flex;
  height: 2rem;
  width: 2rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1px solid rgb(229 231 235);
  border-radius: 0.5rem;
  color: rgb(75 85 99);
  transition: background-color 0.15s;
}

.n-icon-btn:hover,
.n-icon-btn.is-on {
  background: rgb(243 244 246);
}

.dark .n-icon-btn {
  border-color: rgb(55 65 81);
  color: rgb(209 213 219);
}

.dark .n-icon-btn:hover,
.dark .n-icon-btn.is-on {
  background: rgb(31 41 55);
}

.n-cat-btn {
  color: var(--c);
  background: color-mix(in srgb, var(--c) 15%, transparent);
}

.n-cat-btn:hover {
  background: color-mix(in srgb, var(--c) 28%, transparent);
}

.n-cat-btn.is-on {
  color: #fff;
  background: var(--c);
}

/* A category without pop-up: the icon is struck through. */
.n-cat-btn.is-muted::after {
  content: '';
  position: absolute;
  left: 4px;
  right: 4px;
  top: 50%;
  border-top: 2px solid currentColor;
  transform: rotate(-40deg);
}

.n-icon-btn .n-dot {
  position: absolute;
  right: 0.3rem;
  top: 0.3rem;
  height: 0.5rem;
  width: 0.5rem;
  border-radius: 9999px;
  background: rgb(225 29 72);
}

.n-icon-btn .n-count {
  position: absolute;
  right: -0.3rem;
  top: -0.3rem;
  display: flex;
  height: 1rem;
  min-width: 1rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: rgb(225 29 72);
  color: #fff;
  font-size: 0.65rem;
  font-weight: 600;
  line-height: 1;
}

.n-chip {
  display: inline-flex;
  max-width: 100%;
  align-items: center;
  gap: 0.25rem;
  border: 1px solid rgb(229 231 235);
  border-radius: 9999px;
  background: rgb(243 244 246);
  padding: 0.125rem 0.5rem;
  font-size: 0.75rem;
  color: rgb(55 65 81);
}

.n-chip:hover {
  background: rgb(229 231 235);
}

.dark .n-chip {
  border-color: rgb(55 65 81);
  background: rgb(31 41 55);
  color: rgb(229 231 235);
}

.dark .n-chip:hover {
  background: rgb(55 65 81);
}

/* Unfold animation (grid rows 0fr -> 1fr), short. */
.n-fold {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.18s ease;
}

.n-fold.is-open {
  grid-template-rows: 1fr;
}

@media (prefers-reduced-motion: reduce) {
  .n-fold {
    transition: none;
  }
}
</style>
