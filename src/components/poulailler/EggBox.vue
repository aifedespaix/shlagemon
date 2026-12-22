<script setup lang="ts">
import type { BreedingEntry } from '~/composables/useBreedingEggs'
import type { EggItemId } from '~/stores/eggBox'
import { eggTypeMap } from '~/constants/egg'
import { allItems } from '~/data/items'
import { durationMinutes, formatCountdown, hatchDurationForRarity, INCUBATOR_SLOTS, MAX_HATCH_DURATION_MS, MIN_HATCH_DURATION_MS } from '~/utils/egg'

/** Contenu de la boîte à œufs : tuiles d'œufs d'élevage puis d'œufs trouvés. */
const emit = defineEmits<{ started: [] }>()

const audio = useAudioStore()
const eggs = useEggStore()
const box = useEggBoxStore()
const eggMonsModal = useEggMonsModalStore()
const { t } = useI18n()
const isKnown = useKnownShlagemon()
const breedingEggs = useBreedingEggs()

const eggIds = Object.keys(eggTypeMap) as unknown as readonly EggItemId[]
const typeEggs = computed(() => eggIds
  .map(id => ({
    id,
    item: allItems.find(i => i.id === id)!,
    qty: box.eggs[id] ?? 0,
  }))
  .filter(e => e.qty > 0))

const isFull = computed(() => eggs.incubator.length >= INCUBATOR_SLOTS)
const total = computed(() => typeEggs.value.reduce((n, e) => n + e.qty, 0) + breedingEggs.value.length)

const nextSeconds = computed(() => {
  const pending = eggs.incubator.filter(e => e.hatchesAt > eggs.now)
  if (!pending.length)
    return 0
  return Math.ceil((Math.min(...pending.map(e => e.hatchesAt)) - eggs.now) / 1000)
})
const fullMessage = computed(() => {
  if (eggs.incubator.some(e => e.hatchesAt <= eggs.now))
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

function breedingName(entry: BreedingEntry): string {
  return (isKnown(entry.mon.id)
    ? t('common.eggOf', {
        name: t(entry.mon.name),
      })
    : t('common.eggUnknown')) as string
}

function startCommon(id: EggItemId): void {
  if (isFull.value)
    return
  if (eggs.startIncubation(eggTypeMap[id])) {
    box.removeEgg(id)
    audio.playSynthSfx('egSet')
    emit('started')
  }
}

function startBreeding(entry: BreedingEntry): void {
  if (isFull.value)
    return
  if (eggs.startIncubation(entry.type, { isBreeding: true, forcedMonId: entry.monId, forcedRarity: entry.rarity })) {
    box.removeBreedingEgg(entry.id)
    audio.playSynthSfx('egSet')
    emit('started')
  }
}

function showSpecies(id: EggItemId): void {
  eggMonsModal.open(id, allItems.find(i => i.id === id)!)
}
</script>

<template>
  <div class="min-h-0 flex flex-1 flex-col gap-2">
    <p
      v-if="isFull && total > 0"
      class="flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
      role="status"
    >
      <span class="i-carbon:information mt-0.5 shrink-0 text-base" aria-hidden="true" />
      {{ fullMessage }}
    </p>

    <div v-if="total > 0" class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto">
      <ul class="egg-tiles">
        <li v-for="entry in breedingEggs" :key="entry.id" class="relative">
          <button
            type="button"
            class="egg-tile"
            :disabled="isFull"
            :aria-label="t('components.panel.Poulailler.a11y.incubateEgg', { name: breedingName(entry) })"
            @click="startBreeding(entry)"
          >
            <span class="h-11 flex items-center">
              <ShlagemonSilhouette v-if="!isKnown(entry.mon.id)" :id="entry.mon.id" class="h-10 w-10" />
              <PoulaillerEggArt v-else :type="entry.type" idle class="h-11" />
            </span>
            <span class="egg-tile__name">{{ breedingName(entry) }}</span>
            <PoulaillerRarityPips :rarity="entry.rarity" class="text-[0.6875rem] text-gray-600 dark:text-gray-300" />
            <span class="egg-tile__sub">
              <span class="tag-breeding">{{ t('components.panel.Poulailler.breedingTag') }}</span>
              {{ t('components.panel.Poulailler.minutes', { minutes: durationMinutes(hatchDurationForRarity(entry.rarity)) }) }}
            </span>
          </button>
        </li>

        <li v-for="entry in typeEggs" :key="entry.id" class="relative">
          <button
            type="button"
            class="egg-tile"
            :disabled="isFull"
            :aria-label="t('components.panel.Poulailler.a11y.incubateEgg', { name: t(entry.item.name) })"
            @click="startCommon(entry.id)"
          >
            <span class="h-11 flex items-center">
              <PoulaillerEggArt :type="eggTypeMap[entry.id]" idle class="h-11" />
            </span>
            <span class="egg-tile__name">{{ t(entry.item.name) }}</span>
            <span class="egg-tile__sub">{{ t('components.panel.Poulailler.range', { min: minMinutes, max: maxMinutes }) }}</span>
          </button>
          <span class="egg-qty" aria-hidden="true">×<UiNum :value="entry.qty" /></span>
          <button
            type="button"
            class="egg-info"
            :aria-label="`${t(entry.item.name)} — ${t('components.panel.Poulailler.speciesButton')}`"
            :title="t('components.panel.Poulailler.speciesButton')"
            @click="showSpecies(entry.id)"
          >
            <span class="i-carbon:help" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </div>

    <div v-else class="flex flex-1 flex-col items-center justify-center gap-1 p-4 text-center text-gray-600 dark:text-gray-300">
      <PoulaillerEggArt type="psy" idle class="h-12 opacity-40" />
      <p class="mt-1 text-sm font-semibold">
        {{ t('components.panel.Poulailler.emptyBox') }}
      </p>
      <p class="text-xs">
        {{ t('components.panel.Poulailler.emptyBoxHint') }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.egg-tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
  gap: 0.5rem;
}
.egg-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.125rem;
  width: 100%;
  min-height: 7rem;
  padding: 0.625rem 0.375rem 0.5rem;
  border-radius: 0.75rem;
  border: 1px solid rgb(229 231 235);
  background: white;
  text-align: center;
  transition: border-color 0.15s;
}
.dark .egg-tile {
  border-color: rgb(55 65 81);
  background: rgb(31 41 55);
}
.egg-tile:hover:not(:disabled) {
  border-color: rgb(var(--brand-600));
}
.egg-tile:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.egg-tile__name {
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.15;
  margin-top: 0.25rem;
}
.egg-tile__sub {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.6875rem;
  color: rgb(107 114 128);
}
.dark .egg-tile__sub {
  color: rgb(156 163 175);
}
.tag-breeding {
  font-size: 0.5625rem;
  font-weight: 800;
  text-transform: uppercase;
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  background: rgb(252 231 243);
  color: rgb(190 24 93);
}
.dark .tag-breeding {
  background: rgb(131 24 67 / 0.5);
  color: rgb(249 168 212);
}
.egg-qty {
  position: absolute;
  top: 0.375rem;
  right: 0.375rem;
  font-size: 0.6875rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  padding: 0 0.375rem;
  border-radius: 9999px;
  background: rgb(243 244 246);
  pointer-events: none;
}
.dark .egg-qty {
  background: rgb(55 65 81);
}
.egg-info {
  position: absolute;
  top: 0.125rem;
  left: 0.125rem;
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 9999px;
  color: rgb(107 114 128);
  font-size: 0.875rem;
}
.egg-info:hover {
  color: rgb(var(--brand-600));
}
</style>
