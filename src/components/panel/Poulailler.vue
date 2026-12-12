<script setup lang="ts">
import type { BreedingEntry } from '~/composables/useBreedingEggs'
import type { EggType } from '~/stores/egg'
import type { EggItemId } from '~/stores/eggBox'
import type { DialogNode } from '~/type/dialog'
import type { Item } from '~/type/item'
import { eggColorClass, eggTypeMap } from '~/constants/egg'
import { magalieBredouille } from '~/data/characters/magalie-bredouille'
import { allItems } from '~/data/items'
import { durationMinutes, formatCountdown, hatchDurationForRarity, INCUBATOR_SLOTS, MAX_HATCH_DURATION_MS, MIN_HATCH_DURATION_MS } from '~/utils/egg'

/** === Stores ============================================================ */
const eggs = useEggStore()
const box = useEggBoxStore()
const eggMonsModal = useEggMonsModalStore()
const hatchModal = useEggHatchModalStore()
const panel = useMainPanelStore()
const { t, locale } = useI18n()

function onExit() {
  panel.showVillage()
}

function createIntro(next: () => void): DialogNode[] {
  return [
    {
      id: 'intro',
      text: t('components.panel.Poulailler.intro'),
      responses: [
        {
          label: t('components.ui.Infos.ok'),
          type: 'primary',
          action: next,
        },
      ],
    },
  ]
}

function createOutro(_result: string | undefined, exit: () => void): DialogNode[] {
  const key = eggs.incubator.length > 0
    ? 'running'
    : 'idle'
  return [
    {
      id: 'outro',
      text: t(`components.panel.Poulailler.outro.${key}`),
      responses: [
        {
          label: t('components.ui.Infos.ok'),
          type: 'valid',
          action: exit,
        },
      ],
    },
  ]
}

/** === Const / Types ===================================================== */
const eggIds = Object.keys(eggTypeMap) as unknown as readonly EggItemId[]

interface InventoryEntry {
  readonly id: EggItemId
  readonly qty: number
  readonly item: Item
}

/** === Computeds ========================================================= */
const typeEggs = computed<InventoryEntry[]>(() => {
  return eggIds
    .map(id => ({
      id,
      item: allItems.find(i => i.id === id)!,
      qty: box.eggs[id] ?? 0,
    }))
    .filter(e => e.qty > 0)
})

const breedingEggs = useBreedingEggs()

const used = computed(() => eggs.incubator.length)
const isFull = computed(() => used.value >= INCUBATOR_SLOTS)
const hasAnyEgg = computed(() => typeEggs.value.length > 0 || breedingEggs.value.length > 0)

const isKnown = useKnownShlagemon()

/** Œufs de l'incubateur, enrichis pour l'affichage (le plus avancé en premier). */
const slots = computed(() => {
  const now = eggs.now
  const list = eggs.incubator.slice(0, INCUBATOR_SLOTS).map((egg) => {
    const total = Math.max(1, egg.hatchesAt - egg.startedAt)
    const ready = egg.hatchesAt <= now
    return {
      egg,
      ready,
      progress: ready
        ? 1
        : Math.min(1, Math.max(0, (now - egg.startedAt) / total)),
      seconds: Math.max(0, Math.ceil((egg.hatchesAt - now) / 1000)),
      name: egg.isBreeding
        ? eggLabel(egg.base)
        : eggName(egg.type),
    }
  })
  return list.sort((a, b) => a.egg.hatchesAt - b.egg.hatchesAt)
})

const emptySlots = computed(() => Math.max(0, INCUBATOR_SLOTS - slots.value.length))
const readySlots = computed(() => slots.value.filter(s => s.ready))
const nextSeconds = computed(() => {
  const pending = slots.value.filter(s => !s.ready)
  return pending.length ? pending[0].seconds : 0
})

const fullMessage = computed(() => {
  if (readySlots.value.length)
    return t('components.panel.Poulailler.fullReady') as string
  if (nextSeconds.value > 0) {
    return t('components.panel.Poulailler.fullNext', {
      time: formatCountdown(nextSeconds.value),
    }) as string
  }
  return t('components.panel.Poulailler.full') as string
})

const minMinutes = durationMinutes(MIN_HATCH_DURATION_MS)
const maxMinutes = durationMinutes(MAX_HATCH_DURATION_MS)

/** === Helpers =========================================================== */
const timeFormatter = computed(() => new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' }))

function clock(ms: number): string {
  return timeFormatter.value.format(new Date(ms))
}

/** Nom de l'œuf commun correspondant à un type (« Œuf de feu »). */
function eggName(type: EggType): string {
  const id = eggIds.find(i => eggTypeMap[i] === type)
  const item = id
    ? allItems.find(i => i.id === id)
    : undefined
  return item
    ? t(item.name) as string
    : type
}

/** Œuf d'une espèce inconnue : pas de nom (on ne spoile pas l'espèce). */
function eggLabel(mon: { id: string, name: string }): string {
  return (isKnown(mon.id)
    ? t('common.eggOf', {
        name: t(mon.name),
      })
    : t('common.eggUnknown')) as string
}

function breedingName(entry: BreedingEntry): string {
  return eggLabel(entry.mon)
}

/** === Actions =========================================================== */
function startIncubation(id: EggItemId): void {
  if (isFull.value)
    return
  if (eggs.startIncubation(eggTypeMap[id]))
    box.removeEgg(id)
}

function startBreedingIncubation(entry: BreedingEntry): void {
  if (isFull.value)
    return
  if (eggs.startIncubation(entry.type, { isBreeding: true, forcedMonId: entry.monId, forcedRarity: entry.rarity }))
    box.removeBreedingEgg(entry.id)
}

function hatch(id: number): void {
  const mon = eggs.hatchEgg(id)
  if (mon)
    hatchModal.open(mon)
}

function hatchAll(): void {
  const mons = readySlots.value
    .map(s => eggs.hatchEgg(s.egg.id))
    .filter((m): m is NonNullable<typeof m> => !!m)
  if (mons.length)
    hatchModal.openMany(mons)
}

function showEggMons(id: EggItemId): void {
  const item = allItems.find(i => i.id === id)!
  eggMonsModal.open(id, item)
}
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Poulailler.title')"
    :exit-text="t('components.panel.Poulailler.exit')"
    :character="magalieBredouille"
    :create-intro="createIntro"
    :create-outro="createOutro"
    :play-character-track="false"
    @exit="onExit"
  >
    <template #default>
      <div class="henhouse h-full min-h-0 w-full flex-1 overflow-hidden">
        <div class="henhouse__grid h-full gap-2 p-1">
          <!-- Incubateur -->
          <section class="min-h-0 flex flex-col gap-2" aria-labelledby="incubator-title">
            <header class="min-h-9 flex items-center gap-2">
              <h3 id="incubator-title" class="text-sm font-bold">
                {{ t('components.panel.Poulailler.incubator') }}
              </h3>
              <span class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums dark:bg-gray-800">
                {{ t('components.panel.Poulailler.slots', { used, total: INCUBATOR_SLOTS }) }}
              </span>
              <UiButton
                v-if="readySlots.length > 1"
                class="ml-auto"
                variant="plain"
                tone="brand"
                size="sm"
                native-type="button"
                @click="hatchAll"
              >
                <div class="i-game-icons:egg-eye" aria-hidden="true" />
                {{ t('components.panel.Poulailler.hatchAll', { count: readySlots.length }) }}
              </UiButton>
            </header>

            <ul class="tiny-scrollbar min-h-0 flex flex-col gap-2 overflow-y-auto">
              <li
                v-for="slot in slots"
                :key="slot.egg.id"
                class="flex items-center gap-3 border rounded-xl p-2 transition-colors"
                :class="slot.ready
                  ? 'border-brand-600 bg-brand-50 dark:border-brand-500 dark:bg-brand-900/30'
                  : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800'"
              >
                <span
                  class="h-11 w-11 flex shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-900"
                  aria-hidden="true"
                >
                  <span class="i-game-icons:egg-eye h-7 w-7" :class="[eggColorClass(slot.egg.type), slot.ready ? 'animate-pulse-alt animate-count-infinite' : '']" />
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    <span class="truncate text-sm font-semibold">{{ slot.name }}</span>
                    <span
                      v-if="slot.egg.isBreeding"
                      class="shrink-0 rounded bg-pink-100 px-1.5 py-0.5 text-[0.625rem] text-pink-700 font-bold uppercase dark:bg-pink-900/50 dark:text-pink-300"
                    >
                      {{ t('components.panel.Poulailler.breedingTag') }}
                    </span>
                  </div>
                  <div
                    class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
                    role="progressbar"
                    :aria-label="t('components.panel.Poulailler.a11y.progress')"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    :aria-valuenow="Math.round(slot.progress * 100)"
                  >
                    <div
                      class="h-full rounded-full bg-brand-600 transition-[width] duration-1000 ease-linear dark:bg-brand-400"
                      :style="{ width: `${slot.progress * 100}%` }"
                    />
                  </div>
                  <div class="mt-1 flex flex-wrap gap-x-2 text-xs text-gray-600 dark:text-gray-300">
                    <template v-if="slot.ready">
                      <span class="text-brand-ink font-semibold">{{ t('components.panel.Poulailler.ready') }}</span>
                    </template>
                    <template v-else>
                      <span class="tabular-nums">{{ t('components.panel.Poulailler.remaining', { time: formatCountdown(slot.seconds) }) }}</span>
                      <span>{{ t('components.panel.Poulailler.hatchesAt', { time: clock(slot.egg.hatchesAt) }) }}</span>
                    </template>
                    <span>{{ t('components.panel.Poulailler.rarity', { value: slot.egg.rarity }) }}</span>
                  </div>
                </div>
                <UiButton
                  v-if="slot.ready"
                  variant="plain"
                  tone="brand"
                  size="md"
                  native-type="button"
                  :aria-label="t('components.panel.Poulailler.a11y.hatchEgg', { name: slot.name })"
                  @click="hatch(slot.egg.id)"
                >
                  {{ t('components.panel.Poulailler.hatch') }}
                </UiButton>
              </li>

              <li
                v-for="n in emptySlots"
                :key="`empty-${n}`"
                class="min-h-11 flex items-center gap-3 border border-gray-300 rounded-xl border-dashed px-2 py-1.5 text-gray-500 dark:border-gray-600 dark:text-gray-400"
              >
                <span class="i-game-icons:cosmic-egg h-6 w-6 shrink-0 opacity-30" aria-hidden="true" />
                <div class="min-w-0 text-sm">
                  <span class="font-medium">{{ t('components.panel.Poulailler.emptySlot') }}</span>
                  <span v-if="n === 1" class="ml-1 text-xs">
                    · {{ hasAnyEgg ? t('components.panel.Poulailler.emptySlotHint') : t('components.panel.Poulailler.emptySlotNoEgg') }}
                  </span>
                </div>
              </li>
            </ul>
          </section>

          <!-- Boîte à œufs -->
          <section class="min-h-0 flex flex-col gap-2" aria-labelledby="box-title">
            <header class="min-h-9 flex items-center gap-2">
              <h3 id="box-title" class="text-sm font-bold">
                {{ t('components.panel.Poulailler.box') }}
              </h3>
            </header>

            <p
              v-if="isFull && hasAnyEgg"
              class="flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
              role="status"
            >
              <span class="i-carbon:information mt-0.5 shrink-0 text-base" aria-hidden="true" />
              {{ fullMessage }}
            </p>

            <div v-if="hasAnyEgg" class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto">
              <template v-if="breedingEggs.length">
                <h4 v-if="typeEggs.length" class="mb-1 text-xs text-gray-500 font-semibold uppercase dark:text-gray-400">
                  {{ t('components.panel.Poulailler.breedingEggs') }}
                </h4>
                <ul class="mb-2 flex flex-col gap-2">
                  <li
                    v-for="entry in breedingEggs"
                    :key="entry.id"
                    class="min-h-14 flex items-center gap-3 border border-gray-200 rounded-xl bg-white p-2 dark:border-gray-700 dark:bg-gray-800"
                  >
                    <span class="h-11 w-11 flex shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-900" aria-hidden="true">
                      <span v-if="isKnown(entry.mon.id)" class="i-game-icons:cosmic-egg h-7 w-7" :class="eggColorClass(entry.type)" />
                      <ShlagemonSilhouette v-else :id="entry.mon.id" class="h-9 w-9" />
                    </span>
                    <div class="min-w-0 flex-1">
                      <div class="truncate text-sm font-semibold">
                        {{ breedingName(entry) }}
                      </div>
                      <div class="text-xs text-gray-600 dark:text-gray-300">
                        {{ t('components.panel.Poulailler.breedingEggHint', { rarity: entry.rarity, minutes: durationMinutes(hatchDurationForRarity(entry.rarity)) }) }}
                      </div>
                    </div>
                    <UiButton
                      variant="tonal"
                      tone="brand"
                      size="md"
                      native-type="button"
                      :disabled="isFull"
                      :aria-label="t('components.panel.Poulailler.a11y.incubateEgg', { name: breedingName(entry) })"
                      @click="startBreedingIncubation(entry)"
                    >
                      {{ t('components.panel.Poulailler.incubate') }}
                    </UiButton>
                  </li>
                </ul>
              </template>

              <template v-if="typeEggs.length">
                <h4 v-if="breedingEggs.length" class="mb-1 text-xs text-gray-500 font-semibold uppercase dark:text-gray-400">
                  {{ t('components.panel.Poulailler.commonEggs') }}
                </h4>
                <ul class="flex flex-col gap-2">
                  <li
                    v-for="entry in typeEggs"
                    :key="entry.id"
                    class="min-h-14 flex items-center gap-2 border border-gray-200 rounded-xl bg-white p-2 dark:border-gray-700 dark:bg-gray-800"
                  >
                    <button
                      type="button"
                      class="min-h-11 min-w-0 flex flex-1 items-center gap-3 text-left"
                      :aria-label="`${t(entry.item.name)} — ${t('components.panel.Poulailler.speciesButton')}`"
                      @click="showEggMons(entry.id)"
                    >
                      <span class="h-11 w-11 flex shrink-0 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-900" aria-hidden="true">
                        <span v-if="entry.item.icon" class="h-7 w-7" :class="[entry.item.icon, entry.item.iconClass]" />
                      </span>
                      <span class="min-w-0">
                        <span class="flex items-center gap-1.5">
                          <span class="truncate text-sm font-semibold">{{ t(entry.item.name) }}</span>
                          <span class="shrink-0 rounded bg-gray-100 px-1.5 text-xs font-bold tabular-nums dark:bg-gray-700">×{{ entry.qty }}</span>
                        </span>
                        <span class="block text-xs text-gray-600 dark:text-gray-300">
                          {{ t('components.panel.Poulailler.commonEggHint', { min: minMinutes, max: maxMinutes }) }}
                        </span>
                      </span>
                    </button>
                    <UiButton
                      variant="tonal"
                      tone="brand"
                      size="md"
                      native-type="button"
                      :disabled="isFull"
                      :aria-label="t('components.panel.Poulailler.a11y.incubateEgg', { name: t(entry.item.name) })"
                      @click="startIncubation(entry.id)"
                    >
                      {{ t('components.panel.Poulailler.incubate') }}
                    </UiButton>
                  </li>
                </ul>
              </template>
            </div>

            <div v-else class="flex flex-1 flex-col items-center justify-center gap-1 p-4 text-center text-gray-600 dark:text-gray-300">
              <span class="i-game-icons:cosmic-egg h-10 w-10 opacity-30" aria-hidden="true" />
              <p class="text-sm font-semibold">
                {{ t('components.panel.Poulailler.emptyBox') }}
              </p>
              <p class="text-xs">
                {{ t('components.panel.Poulailler.emptyBoxHint') }}
              </p>
            </div>
          </section>
        </div>
      </div>

      <!-- Modals -->
      <EggHatchModal />
      <EggMonsModal />
    </template>
  </PanelPoiDialogFlow>
</template>

<style scoped>
.henhouse {
  container-type: size;
  container-name: henhouse;
}
.henhouse__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  /* Incubateur à sa hauteur naturelle, la boîte prend le reste et défile seule. */
  grid-template-rows: auto minmax(0, 1fr);
}
@container henhouse (min-width: 42rem) {
  .henhouse__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: minmax(0, 1fr);
  }
}
</style>
