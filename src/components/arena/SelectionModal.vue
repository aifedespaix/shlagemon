<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { isLevelTooLow, matchupKind, minLevelFor, sortByAdvantage } from '~/utils/arenaMatchup'
import { looksShiny } from '~/utils/shiny'

/**
 * Choix d'un Shlagémon pour un duel : feuille ancrée en bas sur mobile, modale centrée
 * sur grand écran. L'adversaire reste affiché (types touchables), la liste est triée
 * par avantage de types. Toucher une ligne valide le choix.
 */
interface Props {
  modelValue: boolean
  /** Adversaire du duel. */
  mon: DexShlagemon
  /** Rang du duel (1 à n), pour le titre. */
  rank?: number
  /** Identifiants déjà placés dans l'équipe. */
  selected: string[]
  /** Shlagémon actuellement placé sur ce rang. */
  initial?: DexShlagemon | null
}

const props = withDefaults(defineProps<Props>(), {
  rank: 0,
  initial: null,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'select', mon: DexShlagemon): void
}>()

const open = useVModel(props, 'modelValue', emit)
const { t } = useI18n()
const dex = useShlagedexStore()
const busyIds = useBusyShlagemonIds()
const forecast = useArenaForecast()

type Sort = 'advice' | 'level'
const sort = ref<Sort>('advice')

const ordered = computed(() => {
  const list = sort.value === 'advice'
    ? sortByAdvantage(dex.shlagemons, props.mon, (ally, foe) => Math.log(forecast(ally, foe).margin))
    : [...dex.shlagemons].sort((a, b) => b.lvl - a.lvl)
  return list.map(m => ({
    mon: m,
    verdict: forecast(m, props.mon).verdict,
    kind: matchupKind(m, props.mon),
    busy: busyIds.value.includes(m.id),
    tooLow: isLevelTooLow(m, props.mon),
    // Placé sur un autre rang : le choisir l'échange de place.
    elsewhere: m.id !== props.initial?.id && props.selected.includes(m.id),
  }))
})
const adviceId = computed(() => ordered.value.find(r => !r.busy && !r.tooLow)?.mon.id)
const minLevel = computed(() => minLevelFor(props.mon))

function pick(mon: DexShlagemon) {
  emit('select', mon)
  open.value = false
}
</script>

<template>
  <UiModal v-model="open" class="arena-pick-dialog" size="md" content-padding="none">
    <template #title>
      <span class="min-w-0 flex flex-col">
        <span class="truncate">{{ t('components.arena.SelectionModal.title', { n: rank || 1, name: t(mon.base.name) }) }}</span>
        <span class="text-xs text-gray-600 font-normal dark:text-gray-300">{{ t('components.arena.SelectionModal.hint') }}</span>
      </span>
    </template>
    <div class="flex flex-col">
      <div class="px-4 pb-2">
        <ArenaCombatant :mon="mon" side="enemy" />
      </div>

      <div class="flex gap-2 px-4 pb-2" role="group" :aria-label="t('components.arena.SelectionModal.sort')">
        <UiButton
          size="xs"
          :variant="sort === 'advice' ? 'tonal' : 'ghost'"
          tone="brand"
          :aria-pressed="sort === 'advice'"
          @click="sort = 'advice'"
        >
          {{ t('components.arena.SelectionModal.sortAdvice') }}
        </UiButton>
        <UiButton
          size="xs"
          :variant="sort === 'level' ? 'tonal' : 'ghost'"
          tone="brand"
          :aria-pressed="sort === 'level'"
          @click="sort = 'level'"
        >
          {{ t('components.arena.SelectionModal.sortLevel') }}
        </UiButton>
      </div>

      <ul class="pick-list px-4 pb-4">
        <li v-for="row in ordered" :key="row.mon.id">
          <button
            type="button"
            class="pick-row"
            :class="{ 'is-current': row.mon.id === initial?.id, 'is-busy': row.busy || row.tooLow }"
            :disabled="row.busy || row.tooLow"
            @click="pick(row.mon)"
          >
            <span class="h-12 w-12 flex-none">
              <ShlagemonImage :id="row.mon.base.id" :alt="t(row.mon.base.name)" :shiny="row.mon.isShiny" :ultra="row.mon.isUltra" class="h-full w-full object-contain" />
            </span>
            <span class="min-w-0 flex-1 text-left">
              <span class="flex items-center gap-2">
                <span class="truncate font-bold" :class="{ 'shiny-text': looksShiny(row.mon) }">{{ t(row.mon.base.name) }}</span>
                <span class="flex-none text-xs text-gray-600 dark:text-gray-300">{{ t('components.arena.SelectionModal.level', { n: row.mon.lvl }) }}</span>
              </span>
              <span class="mt-1 flex flex-wrap items-center gap-1.5">
                <span v-if="!row.tooLow" class="note" :class="`is-${row.verdict}`">{{ t(`components.arena.Forecast.${row.verdict}`) }}</span>
                <span v-if="row.tooLow" class="note">{{ t('components.arena.SelectionModal.tooLow', { n: minLevel }) }}</span>
                <span v-else-if="row.busy" class="note">{{ t('components.arena.SelectionModal.busy') }}</span>
                <span v-else-if="row.mon.id === initial?.id" class="note">{{ t('components.arena.SelectionModal.current') }}</span>
                <span v-else-if="row.elsewhere" class="note">{{ t('components.arena.SelectionModal.elsewhere') }}</span>
                <span v-else-if="row.mon.id === adviceId && sort === 'advice'" class="note is-advice">{{ t('components.arena.SelectionModal.advice') }}</span>
              </span>
            </span>
            <span class="flex flex-none items-center gap-1.5" @click.stop>
              <ShlagemonTypeIcon v-for="type in row.mon.base.types" :key="type.id" :value="type" size="lg" />
            </span>
            <ArenaMatchupBadge v-if="!row.tooLow" :kind="row.kind" compact class="flex-none" />
          </button>
        </li>
      </ul>
    </div>
  </UiModal>
</template>

<style>
.arena-pick-dialog .pick-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  list-style: none;
  padding-top: 2px;
}
.arena-pick-dialog .pick-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 60px;
  padding: 6px 10px;
  border-radius: 12px;
  border: 1.5px solid rgb(148 163 184 / 0.4);
  background: transparent;
  cursor: pointer;
  text-align: left;
}
.arena-pick-dialog .pick-row:hover {
  background: rgb(148 163 184 / 0.12);
}
.arena-pick-dialog .pick-row.is-current {
  border-color: #3b82f6;
  background: rgb(59 130 246 / 0.1);
}
.arena-pick-dialog .pick-row.is-busy {
  opacity: 0.45;
  cursor: not-allowed;
}
.arena-pick-dialog .pick-row:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 2px;
}
.arena-pick-dialog .note {
  font-size: 11px;
  font-weight: 700;
  padding: 1px 8px;
  border-radius: 99px;
  background: rgb(148 163 184 / 0.25);
}
.arena-pick-dialog .note.is-win {
  background: #dcfce7;
  color: #166534;
}
.arena-pick-dialog .note.is-close {
  background: #fef3c7;
  color: #92400e;
}
.arena-pick-dialog .note.is-lose {
  background: #fee2e2;
  color: #7f1d1d;
}
.arena-pick-dialog .note.is-advice {
  background: rgb(var(--brand-solid) / 0.16);
  color: rgb(var(--brand-ink));
}
</style>
