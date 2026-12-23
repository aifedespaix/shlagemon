<script setup lang="ts">
import type { BaseShlagemon } from '~/type'
import type { DexShlagemon } from '~/type/shlagemon'
import { zoneGuests } from '~/data/anomalyGuests'
import { useDexDetailModalStore } from '~/stores/dexDetailModal'
import { hasShiny } from '~/utils/shiny'
/**
 * Shlagémons of the current zone: overview (captured / shiny / rarity 100),
 * quick filters, then one tile per species with its own status badges.
 * Tapping an owned species opens the sheet of the player's Shlagemon on top.
 */
type Filter = 'all' | 'missing' | 'notShiny' | 'notMax' | 'notUltra' | 'notMax200'

const modal = useZoneMonsModalStore()
const zone = useZoneStore()
const anomaly = useAnomalyStore()
const dex = useShlagedexStore()
const detail = useDexDetailModalStore()
const { t } = useI18n()

const filter = ref<Filter>('all')

function toRow(base: BaseShlagemon) {
  const mon = dex.shlagemons.find(m => m.base.id === base.id)
  return {
    base,
    mon,
    owned: !!mon,
    shiny: hasShiny(mon),
    ultra: mon?.isUltra === true,
    ultraOwned: mon?.ultraUnlocked === true,
    max: (mon?.rarity ?? 0) >= 100,
    max200: (mon?.rarity ?? 0) >= 200,
  }
}

const rows = computed(() => (zone.current.shlagemons || []).map(toRow))
/** Évolutions, légendaires et starters que l'anomalie fait sortir ici (hors complétion de zone). */
const guestRows = computed(() => {
  const guests = anomaly.active ? zoneGuests[zone.current.id] : undefined
  return guests
    ? [
        ...guests.evolutions,
        ...guests.rares,
      ].map(toRow)
    : []
})
const allRows = computed(() => [
  ...rows.value,
  ...guestRows.value,
])

const total = computed(() => rows.value.length)
/** Ultra shiny et rareté 200 n'apparaissent qu'une fois l'anomalie déclenchée. */
const stats = computed(() => [
  { key: 'captured', n: rows.value.filter(r => r.owned).length, icon: 'i-carbon-checkmark-filled' },
  { key: 'shiny', n: rows.value.filter(r => r.shiny).length, icon: 'i-mdi-star-four-points' },
  { key: 'max', n: rows.value.filter(r => r.max).length, icon: 'i-carbon-trophy-filled' },
  ...(anomaly.active
    ? [
        { key: 'ultra', n: rows.value.filter(r => r.ultraOwned).length, icon: 'i-mdi-star-four-points' },
        { key: 'max200', n: rows.value.filter(r => r.max200).length, icon: 'i-mdi-diamond-stone' },
      ]
    : []),
])
const complete = computed(() => total.value > 0 && stats.value.every(s => s.n === total.value))

const filters = computed<Filter[]>(() => anomaly.active
  ? [
      'all',
      'missing',
      'notShiny',
      'notMax',
      'notUltra',
      'notMax200',
    ]
  : ['all', 'missing', 'notShiny', 'notMax'])
const counts = computed<Record<Filter, number>>(() => ({
  all: allRows.value.length,
  missing: allRows.value.filter(r => !r.owned).length,
  notShiny: allRows.value.filter(r => !r.shiny).length,
  notMax: allRows.value.filter(r => !r.max).length,
  notUltra: allRows.value.filter(r => !r.ultraOwned).length,
  notMax200: allRows.value.filter(r => !r.max200).length,
}))
function matches(r: ReturnType<typeof toRow>) {
  if (filter.value === 'missing')
    return !r.owned
  if (filter.value === 'notShiny')
    return !r.shiny
  if (filter.value === 'notMax')
    return !r.max
  if (filter.value === 'notUltra')
    return !r.ultraOwned
  if (filter.value === 'notMax200')
    return !r.max200
  return true
}

const sections = computed(() => [
  {
    key: 'natives',
    rows: rows.value.filter(matches),
  },
  {
    key: 'guests',
    rows: guestRows.value.filter(matches),
  },
].filter(section => section.rows.length))

function openSheet(mon: DexShlagemon | undefined) {
  if (mon)
    detail.open(mon)
}

watch(() => modal.isVisible, (v) => {
  if (v)
    filter.value = 'all'
})
</script>

<template>
  <UiModal v-model="modal.isVisible" size="lg">
    <template #title>
      <BallIcon class="h-5 w-5" />
      {{ t('components.zone.MonsModal.title', { zone: t(zone.current.name) }) }}
    </template>
    <div class="flex flex-col gap-3 p-1">
      <div class="summary" :class="[complete && 'summary--done', anomaly.active && 'summary--wide']">
        <div v-for="s in stats" :key="s.key" class="stat" :class="`stat--${s.key}`">
          <div class="flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold sm:gap-1.5 sm:text-xs">
            <span :class="s.icon" class="icon" aria-hidden="true" />
            {{ t(`components.zone.MonsModal.stat.${s.key}`) }}
            <span class="ml-auto tabular-nums">{{ s.n }}/{{ total }}</span>
          </div>
          <div
            class="bar"
            role="progressbar"
            :aria-valuenow="s.n"
            aria-valuemin="0"
            :aria-valuemax="total"
            :aria-label="t(`components.zone.MonsModal.stat.${s.key}`)"
          >
            <i :style="{ width: `${total ? (s.n / total) * 100 : 0}%` }" />
          </div>
        </div>
        <p v-if="complete" class="done">
          {{ t('components.zone.MonsModal.complete') }}
        </p>
      </div>

      <div class="chips" role="group" :aria-label="t('components.zone.MonsModal.filters')">
        <button
          v-for="f in filters"
          :key="f"
          type="button"
          class="chip"
          :class="filter === f && 'chip--on'"
          :aria-pressed="filter === f"
          @click="filter = f"
        >
          {{ t(`components.zone.MonsModal.filter.${f}`) }}
          <span class="tabular-nums opacity-70">{{ counts[f] }}</span>
        </button>
      </div>

      <template v-for="section in sections" :key="section.key">
        <h3 v-if="section.key === 'guests'" class="m-0 text-xs font-bold opacity-80">
          {{ t('components.zone.MonsModal.guests') }}
        </h3>
        <ul class="grid">
          <li v-for="r in section.rows" :key="r.base.id">
            <component
              :is="r.owned ? 'button' : 'div'"
              :type="r.owned ? 'button' : undefined"
              class="tile"
              :class="{ 'tile--unknown': !r.owned, 'tile--owned': r.owned, 'tile--shiny': r.shiny }"
              :aria-haspopup="r.owned ? 'dialog' : undefined"
              @click="openSheet(r.mon)"
            >
              <ShlagemonImage
                v-if="r.owned"
                :id="r.base.id"
                :alt="t(r.base.name)"
                :shiny="r.shiny"
                :ultra="r.ultra"
                class="h-16 w-16 object-contain"
              />
              <ShlagemonSilhouette
                v-else
                :id="r.base.id"
                class="h-16 w-16 object-contain"
              />
              <span class="name">{{ t(r.base.name) }}</span>
              <div class="badges">
                <span
                  class="badge badge--captured"
                  :class="r.owned && 'badge--on'"
                  :title="t(`components.zone.MonsModal.badge.${r.owned ? 'captured' : 'missing'}`)"
                >
                  <span class="i-carbon-checkmark-filled" aria-hidden="true" />
                  <span class="sr-only">{{ t(`components.zone.MonsModal.badge.${r.owned ? 'captured' : 'missing'}`) }}</span>
                </span>
                <span
                  class="badge badge--shiny"
                  :class="r.shiny && 'badge--on'"
                  :title="t(`components.zone.MonsModal.badge.${r.shiny ? 'shiny' : 'notShiny'}`)"
                >
                  <span class="i-mdi-star-four-points" aria-hidden="true" />
                  <span class="sr-only">{{ t(`components.zone.MonsModal.badge.${r.shiny ? 'shiny' : 'notShiny'}`) }}</span>
                </span>
                <span
                  class="badge badge--max"
                  :class="r.max && 'badge--on'"
                  :title="t(`components.zone.MonsModal.badge.${r.max ? 'max' : 'notMax'}`)"
                >
                  100
                  <span class="sr-only">{{ t(`components.zone.MonsModal.badge.${r.max ? 'max' : 'notMax'}`) }}</span>
                </span>
                <template v-if="anomaly.active">
                  <span
                    class="badge badge--ultra"
                    :class="r.ultraOwned && 'badge--on'"
                    :title="t(`components.zone.MonsModal.badge.${r.ultraOwned ? 'ultra' : 'notUltra'}`)"
                  >
                    <span class="i-mdi-star-four-points" aria-hidden="true" />
                    <span class="sr-only">{{ t(`components.zone.MonsModal.badge.${r.ultraOwned ? 'ultra' : 'notUltra'}`) }}</span>
                  </span>
                  <span
                    class="badge badge--max200"
                    :class="r.max200 && 'badge--on'"
                    :title="t(`components.zone.MonsModal.badge.${r.max200 ? 'max200' : 'notMax200'}`)"
                  >
                    200
                    <span class="sr-only">{{ t(`components.zone.MonsModal.badge.${r.max200 ? 'max200' : 'notMax200'}`) }}</span>
                  </span>
                </template>
              </div>
            </component>
          </li>
        </ul>
      </template>
      <p v-if="!sections.length" class="empty">
        {{ t('components.zone.MonsModal.empty') }}
      </p>
    </div>
  </UiModal>
</template>

<style scoped>
.summary--wide {
  grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr));
}
.stat--ultra {
  --c: rgb(217 70 239);
}
.stat--max200 {
  --c: rgb(236 72 153);
}
.badges {
  flex-wrap: wrap;
  justify-content: center;
}
.badge--on.badge--ultra {
  background: rgb(217 70 239 / 0.2);
  color: rgb(162 28 175);
}
.badge--on.badge--max200 {
  background: rgb(236 72 153 / 0.2);
  color: rgb(190 24 93);
}
:global(.dark .badge--on.badge--ultra) {
  color: rgb(240 171 252);
}
:global(.dark .badge--on.badge--max200) {
  color: rgb(249 168 212);
}
.summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.625rem;
  padding: 0.75rem 0.625rem;
  border-radius: 1rem;
  border: 1px solid rgb(128 128 150 / 0.25);
  background: rgb(128 128 150 / 0.07);
}
.summary--done {
  border-color: rgb(34 197 94 / 0.5);
  background: rgb(34 197 94 / 0.1);
}
.done {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
  color: rgb(21 128 61);
}
:global(.dark .done) {
  color: rgb(134 239 172);
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  min-width: 0;
  --c: rgb(34 197 94);
}
.stat--shiny {
  --c: rgb(245 158 11);
}
.stat--max {
  --c: rgb(139 92 246);
}
.icon {
  color: var(--c);
  flex-shrink: 0;
}
.bar {
  height: 6px;
  border-radius: 3px;
  background: rgb(128 128 150 / 0.25);
  overflow: hidden;
}
.bar i {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--c);
  transition: width 0.3s;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2rem;
  padding: 0 0.75rem;
  border-radius: 999px;
  border: 1px solid rgb(128 128 150 / 0.35);
  background: transparent;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}
.chip--on {
  background: rgb(128 128 150 / 0.22);
  border-color: currentColor;
}
.grid {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(6rem, 1fr));
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.tile {
  width: 100%;
  height: 100%;
  font: inherit;
  color: inherit;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.5rem 0.25rem;
  border: 1px solid rgb(128 128 150 / 0.25);
  border-radius: 0.875rem;
  background: rgb(128 128 150 / 0.07);
  text-align: center;
}
.tile--owned {
  cursor: pointer;
  transition:
    background-color 0.15s,
    transform 0.15s;
}
.tile--owned:hover {
  background: rgb(128 128 150 / 0.18);
}
.tile--owned:active {
  transform: scale(0.97);
}
.tile--owned:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 1px;
}
.tile--unknown {
  opacity: 0.7;
}
.tile--shiny {
  border-color: rgb(245 158 11 / 0.6);
}
.name {
  flex-shrink: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
  text-wrap: balance;
  font-size: 0.75rem;
  line-height: 1.2;
  font-weight: 600;
}
.badges {
  display: flex;
  gap: 0.25rem;
}
.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 0.25rem;
  border-radius: 999px;
  font-size: 0.625rem;
  font-weight: 700;
  line-height: 1;
  background: rgb(128 128 150 / 0.18);
  color: rgb(128 128 150 / 0.7);
}
.badge--on.badge--captured {
  background: rgb(34 197 94 / 0.2);
  color: rgb(21 128 61);
}
.badge--on.badge--shiny {
  background: rgb(245 158 11 / 0.22);
  color: rgb(180 83 9);
}
.badge--on.badge--max {
  background: rgb(139 92 246 / 0.2);
  color: rgb(109 40 217);
}
:global(.dark .badge--on.badge--captured) {
  color: rgb(134 239 172);
}
:global(.dark .badge--on.badge--shiny) {
  color: rgb(252 211 77);
}
:global(.dark .badge--on.badge--max) {
  color: rgb(196 181 253);
}
.empty {
  margin: 0;
  padding: 1rem;
  text-align: center;
  font-size: 0.875rem;
  opacity: 0.7;
}
</style>
