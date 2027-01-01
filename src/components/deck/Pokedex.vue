<script setup lang="ts">
import type { DeckSort } from '~/stores/deckFilter'
import type { BaseShlagemon, TypeName } from '~/type'
import { allShlagemons } from '~/data/shlagemons'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { useDeckFilterStore } from '~/stores/deckFilter'
import { typeIcons } from '~/utils/typeIcons'

/**
 * Shlagédex public, dessiné comme un boîtier : à gauche l'écran qui montre le
 * Shlagémon choisi, à droite la fiche, le clavier des types et la liste.
 * Sur mobile les deux volets s'empilent et la fiche s'ouvre en modale.
 */
const { t } = useI18n()
const filter = useDeckFilterStore()
const typeChart = useTypeChartModalStore()

// Numéro stable, indépendant de la langue et du tri.
const numbered = [...allShlagemons].sort((a, b) => a.id.localeCompare(b.id))
const numbers = new Map(numbered.map((mon, i) => [
  mon.id,
  String(i + 1).padStart(3, '0'),
]))
const keys = Object.values(shlagemonTypes).filter(type =>
  allShlagemons.some(mon => mon.types.some(own => own.id === type.id)),
)
const sorts: DeckSort[] = ['number', 'name', 'type']

const typeFilter = ref<TypeName | null>(null)

const displayed = computed(() => {
  const q = filter.search.trim().toLowerCase()
  const result = numbered.filter(mon =>
    t(mon.name).toLowerCase().includes(q)
    && (!typeFilter.value || mon.types.some(type => type.id === typeFilter.value)),
  )
  if (filter.sortBy === 'name')
    result.sort((a, b) => t(a.name).localeCompare(t(b.name)))
  else if (filter.sortBy === 'type')
    result.sort((a, b) => t(a.types[0].name).localeCompare(t(b.types[0].name)))
  return result
})

const chosen = shallowRef<BaseShlagemon | null>(null)
const selected = computed(() => chosen.value ?? displayed.value[0] ?? numbered[0])

const showCard = ref(false)
const listRef = ref<HTMLElement | null>(null)

/** Choisit un Shlagémon et l'amène dans la partie visible de la liste, sans bouger la page. */
async function select(mon: BaseShlagemon) {
  chosen.value = mon
  await nextTick()
  const list = listRef.value
  const row = list?.querySelector<HTMLElement>(`[data-mon="${mon.id}"]`)
  if (!list || !row)
    return
  const top = row.offsetTop
  const bottom = top + row.offsetHeight
  if (top < list.scrollTop)
    list.scrollTop = top
  else if (bottom > list.scrollTop + list.clientHeight)
    list.scrollTop = bottom - list.clientHeight
}

function step(delta: number) {
  const mons = displayed.value
  if (!mons.length)
    return
  const index = mons.findIndex(mon => mon.id === selected.value.id)
  const next = index < 0
    ? 0
    : (index + delta + mons.length) % mons.length
  select(mons[next])
}

function random() {
  const others = displayed.value.filter(mon => mon.id !== selected.value.id)
  if (others.length)
    select(others[Math.floor(Math.random() * others.length)])
}

function toggleType(id: TypeName) {
  typeFilter.value = typeFilter.value === id
    ? null
    : id
  if (listRef.value)
    listRef.value.scrollTop = 0
}

function cycleSort() {
  filter.sortBy = sorts[(sorts.indexOf(filter.sortBy) + 1) % sorts.length]
}

function resetFilters() {
  filter.search = ''
  typeFilter.value = null
}

onKeyStroke([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
], (event) => {
  const target = event.target as HTMLElement
  if (target.closest('input, textarea, select, dialog'))
    return
  event.preventDefault()
  step({
    ArrowUp: -1,
    ArrowDown: 1,
    ArrowLeft: -10,
    ArrowRight: 10,
  }[event.key] ?? 0)
})
</script>

<template>
  <div class="dex">
    <!-- Volet gauche : l'appareil et son écran. -->
    <section class="dex-half dex-left">
      <header class="dex-top">
        <span class="dex-lens" aria-hidden="true" />
        <span class="dex-leds" aria-hidden="true"><i /><i /><i /></span>
        <h1 class="dex-title">
          {{ t('components.deck.Pokedex.title') }}
        </h1>
        <button
          v-tooltip="t('components.deck.Pokedex.typeChart')"
          type="button"
          class="dex-key dex-chart"
          :aria-label="t('components.deck.Pokedex.typeChart')"
          @click="typeChart.open(selected.types[0].id)"
        >
          <span class="i-carbon-data-table" aria-hidden="true" />
        </button>
      </header>

      <div class="dex-bezel">
        <div class="dex-screen dex-view">
          <div :key="selected.id" class="dex-sprite">
            <ShlagemonImage :id="selected.id" :alt="t(selected.name)" />
          </div>
          <div class="dex-types">
            <ShlagemonType
              v-for="type in selected.types"
              :key="type.id"
              :value="type"
              size="sm"
              open-on-click
            />
          </div>
        </div>
        <div class="dex-bezel-foot">
          <button
            v-tooltip="t('components.deck.Pokedex.random')"
            type="button"
            class="dex-random"
            :aria-label="t('components.deck.Pokedex.random')"
            @click="random"
          >
            <span class="i-game-icons-rolling-dices" aria-hidden="true" />
          </button>
          <span class="dex-speaker" aria-hidden="true"><i /><i /><i /></span>
        </div>
      </div>

      <div class="dex-controls">
        <button type="button" class="dex-pad dex-pad-prev" :aria-label="t('components.deck.Pokedex.previous')" @click="step(-1)">
          <span class="i-carbon-caret-left" aria-hidden="true" />
        </button>
        <button type="button" class="dex-lcd md:hidden!" @click="showCard = true">
          <span class="dex-lcd-number">{{ t('components.deck.Pokedex.number', { n: numbers.get(selected.id) }) }}</span>
          <span class="dex-lcd-name">{{ t(selected.name) }}</span>
          <span class="dex-lcd-more">{{ t('components.deck.Pokedex.card') }} ▸</span>
        </button>
        <div class="dex-lcd hidden! md:flex!">
          <span class="dex-lcd-number">{{ t('components.deck.Pokedex.number', { n: numbers.get(selected.id) }) }}</span>
          <span class="dex-lcd-name">{{ t(selected.name) }}</span>
        </div>
        <button type="button" class="dex-pad dex-pad-next" :aria-label="t('components.deck.Pokedex.next')" @click="step(1)">
          <span class="i-carbon-caret-right" aria-hidden="true" />
        </button>
        <button
          v-tooltip="t('components.deck.Pokedex.back10')"
          type="button"
          class="dex-pad dex-pad-back"
          :aria-label="t('components.deck.Pokedex.back10')"
          @click="step(-10)"
        >
          <span class="i-carbon-skip-back-filled" aria-hidden="true" />
        </button>
        <button
          v-tooltip="t('components.deck.Pokedex.forward10')"
          type="button"
          class="dex-pad dex-pad-forward"
          :aria-label="t('components.deck.Pokedex.forward10')"
          @click="step(10)"
        >
          <span class="i-carbon-skip-forward-filled" aria-hidden="true" />
        </button>
      </div>
    </section>

    <!-- Volet droit : la fiche (PC), le clavier des types et la liste. -->
    <section class="dex-half dex-right">
      <div class="dex-screen dex-card tiny-scrollbar hidden md:block">
        <DeckDetail :mon="selected" @open-mon="select" />
      </div>

      <div class="dex-keypad" role="group" :aria-label="t('components.deck.Pokedex.types')">
        <button
          v-for="type in keys"
          :key="type.id"
          v-tooltip="t(type.name)"
          type="button"
          class="dex-type-key"
          :class="{ 'is-on': typeFilter === type.id }"
          :style="{ '--c': type.color }"
          :aria-label="t(type.name)"
          :aria-pressed="typeFilter === type.id"
          @click="toggleType(type.id)"
        >
          <span :class="typeIcons[type.id]" aria-hidden="true" />
        </button>
      </div>

      <div class="flex gap-2">
        <UiSearchInput v-model="filter.search" size="md" :placeholder="t('components.deck.Pokedex.search')" class="flex-1" />
        <button type="button" class="dex-key dex-sort" @click="cycleSort">
          {{ t('components.deck.Pokedex.sortBy', { sort: t(`components.deck.Pokedex.sort.${filter.sortBy}`) }) }}
        </button>
      </div>

      <div ref="listRef" class="dex-screen dex-list tiny-scrollbar">
        <button
          v-for="mon in displayed"
          :key="mon.id"
          type="button"
          class="dex-row"
          :class="{ 'is-on': mon.id === selected.id }"
          :data-mon="mon.id"
          :aria-current="mon.id === selected.id"
          @click="select(mon)"
        >
          <span class="dex-row-number">{{ numbers.get(mon.id) }}</span>
          <span class="h-10 w-10 flex-none">
            <ShlagemonImage :id="mon.id" alt="" />
          </span>
          <span class="min-w-0 flex-1 truncate font-semibold">{{ t(mon.name) }}</span>
          <span
            v-for="type in mon.types"
            :key="type.id"
            class="dex-dot"
            :style="{ '--c': type.color }"
            :aria-label="t(type.name)"
            role="img"
          >
            <span :class="typeIcons[type.id]" aria-hidden="true" />
          </span>
        </button>
        <div v-if="!displayed.length" class="flex flex-col items-center gap-2 p-4 text-center text-sm">
          <p>{{ t('components.deck.Pokedex.empty') }}</p>
          <button type="button" class="dex-key" @click="resetFilters">
            {{ t('components.deck.Pokedex.reset') }}
          </button>
        </div>
      </div>
    </section>

    <UiModal v-model="showCard" :title="t(selected.name)" @close="showCard = false">
      <DeckDetail :mon="selected" @open-mon="select" />
    </UiModal>
  </div>
</template>

<style scoped>
.dex {
  --shell: #c23b33;
  --shell-deep: #a42f29;
  --shell-edge: #6f1d19;
  --screen: #101826;
  --screen-ink: #e5edf7;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  max-width: 60rem;
  margin: 0 auto;
}
:global(html.dark .dex) {
  --shell: #93302a;
  --shell-deep: #7a2621;
  --shell-edge: #4a1310;
  --screen: #080d16;
}
.dex-half {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-height: 0;
  padding: 0.6rem;
  background: var(--shell);
}
.dex-left {
  flex: none;
  border-radius: 1rem 1rem 0 0;
}
.dex-right {
  flex: 1;
  border-top: 4px solid var(--shell-edge);
  border-radius: 0 0 1rem 1rem;
}
.dex-top {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.dex-lens {
  position: relative;
  width: 2.5rem;
  height: 2.5rem;
  flex: none;
  border: 4px solid #e5e7eb;
  border-radius: 50%;
  background: #2f55c9;
}
.dex-lens::after {
  content: '';
  position: absolute;
  top: 5px;
  left: 6px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #a9c1ff;
}
.dex-leds {
  display: flex;
  align-self: flex-start;
  gap: 0.4rem;
}
.dex-leds i {
  width: 0.7rem;
  height: 0.7rem;
  border: 1px solid var(--shell-edge);
  border-radius: 50%;
  background: #ef4444;
}
.dex-leds i:nth-child(2) {
  background: #facc15;
}
.dex-leds i:nth-child(3) {
  background: #22c55e;
}
.dex-title {
  flex: 1;
  min-width: 0;
  color: #fff;
  font-size: 1.15rem;
  font-weight: 800;
  text-align: right;
}
.dex-key {
  min-width: 40px;
  min-height: 36px;
  padding: 0 0.7rem;
  border-radius: 0.5rem;
  background: #f1f5f9;
  color: #1e293b;
  font-size: 0.8rem;
  font-weight: 700;
}
.dex-chart {
  display: grid;
  place-items: center;
  font-size: 1.15rem;
}
.dex-sort {
  flex: none;
  white-space: nowrap;
}
.dex-bezel {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-height: 0;
  padding: 0.5rem 0.5rem 0.25rem;
  border-radius: 0.6rem 0.6rem 0.6rem 2rem;
  background: #e8eaee;
}
.dex-screen {
  border-radius: 0.5rem;
  background: var(--screen);
  color: var(--screen-ink);
}
.dex-view {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  height: clamp(7rem, 22dvh, 16rem);
  padding: 0.5rem;
}
.dex-sprite {
  width: 100%;
  min-height: 0;
  flex: 1;
  animation: dex-boot 0.25s ease-out;
}
.dex-sprite :deep(picture) {
  margin: 0 auto;
}
@keyframes dex-boot {
  from {
    opacity: 0;
    transform: scaleY(0.15);
  }
}
:global(html.reduce-motion .dex-sprite) {
  animation: none;
}
.dex-types {
  display: flex;
  gap: 0.35rem;
}
.dex-bezel-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0.5rem 0 1rem;
}
.dex-random {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border-radius: 50%;
  background: var(--shell);
  color: #fff;
  font-size: 1.25rem;
}
.dex-speaker {
  display: grid;
  gap: 3px;
}
.dex-speaker i {
  width: 1.75rem;
  height: 3px;
  background: var(--shell);
}
.dex-controls {
  display: grid;
  grid-template-columns: 48px 1fr 48px;
  grid-template-areas: 'prev lcd next';
  align-items: stretch;
  gap: 0.5rem;
}
.dex-pad {
  display: grid;
  min-height: 48px;
  place-items: center;
  border-radius: 0.5rem;
  background: #1f2430;
  color: #fff;
  font-size: 1.4rem;
}
.dex-pad-prev {
  grid-area: prev;
}
.dex-pad-next {
  grid-area: next;
}
.dex-pad-back,
.dex-pad-forward {
  display: none;
}
.dex-lcd {
  grid-area: lcd;
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0.25rem 0.5rem;
  border-radius: 0.5rem;
  background: #9fbf8f;
  color: #17260f;
  line-height: 1.2;
}
.dex-lcd-number,
.dex-lcd-more {
  font-size: 0.7rem;
  font-weight: 600;
}
.dex-lcd-name {
  max-width: 100%;
  overflow: hidden;
  font-size: 1.05rem;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dex button:active {
  filter: brightness(0.85);
}
.dex button:focus-visible {
  outline: 3px solid #facc15;
  outline-offset: 1px;
}
.dex-keypad {
  display: flex;
  flex: none;
  gap: 0.25rem;
  overflow-x: auto;
  scrollbar-width: none;
}
.dex-type-key {
  display: grid;
  width: 40px;
  height: 40px;
  flex: none;
  place-items: center;
  border-bottom: 4px solid var(--c);
  border-radius: 0.35rem;
  background: #31429a;
  color: #fff;
  font-size: 1.15rem;
}
.dex-type-key.is-on {
  background: var(--c);
  border-bottom-color: #fff;
  text-shadow: 0 0 3px #000;
}
.dex-list {
  position: relative;
  flex: 1;
  min-height: 7rem;
  padding: 0.25rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.dex-row {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
  padding: 0.15rem 0.5rem;
  border-radius: 0.35rem;
  text-align: left;
}
.dex-row:hover {
  background: rgb(148 163 184 / 0.18);
}
.dex-row.is-on {
  background: #9fbf8f;
  color: #17260f;
}
.dex-row-number {
  width: 2rem;
  flex: none;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  opacity: 0.7;
}
.dex-dot {
  display: grid;
  width: 20px;
  height: 20px;
  flex: none;
  place-items: center;
  border-radius: 50%;
  background: var(--c);
  color: #fff;
  font-size: 12px;
}
.dex-card {
  height: 12.5rem;
  flex: none;
  padding: 0.75rem;
  overflow-y: auto;
}

/* Petits écrans : on resserre pour que le boîtier tienne sans défiler. */
@media (max-width: 767px) and (max-height: 700px) {
  .dex-half {
    gap: 0.35rem;
    padding: 0.45rem;
  }
  .dex-bezel {
    gap: 0;
    padding: 0.35rem 0.35rem 0;
  }
  .dex-view {
    height: 6.5rem;
    padding: 0.35rem;
  }
}

@media (min-width: 768px) {
  .dex {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
  }
  .dex-half {
    padding: 1rem;
    gap: 0.75rem;
  }
  /* La charnière est entre les deux volets ; le droit a le décroché du couvercle. */
  .dex-left {
    border-right: 10px solid var(--shell-edge);
    border-radius: 1.25rem 0 0 1.25rem;
  }
  .dex-right {
    border-top: 0;
    border-radius: 0 0 1.25rem 0;
    margin-top: 2rem;
    position: relative;
  }
  .dex-right::before {
    content: '';
    position: absolute;
    bottom: 100%;
    left: 0;
    width: 55%;
    height: 2rem;
    background: var(--shell);
    clip-path: polygon(0 0, 75% 0, 100% 100%, 0 100%);
  }
  .dex-bezel {
    flex: 1;
    padding: 0.75rem 0.75rem 0.4rem;
  }
  .dex-view {
    flex: 1;
    min-height: 0;
    height: auto;
  }
  .dex-controls {
    grid-template-columns: 48px 1fr 48px;
    grid-template-areas:
      'prev lcd next'
      'back lcd forward';
  }
  .dex-pad-back,
  .dex-pad-forward {
    display: grid;
  }
  .dex-pad-back {
    grid-area: back;
  }
  .dex-pad-forward {
    grid-area: forward;
  }
  .dex-lcd-name {
    font-size: 1.5rem;
  }
  .dex-keypad {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(40px, 1fr));
    overflow: visible;
  }
  .dex-type-key {
    width: 100%;
  }
}
</style>
