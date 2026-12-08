<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { matchupKind, sortByAdvantage } from '~/utils/arenaMatchup'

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
const uid = useId()

type Sort = 'advice' | 'level'
const sort = ref<Sort>('advice')

const ordered = computed(() => {
  const list = sort.value === 'advice'
    ? sortByAdvantage(dex.shlagemons, props.mon)
    : [...dex.shlagemons].sort((a, b) => b.lvl - a.lvl)
  return list.map(m => ({
    mon: m,
    kind: matchupKind(m, props.mon),
    busy: busyIds.value.includes(m.id),
    // Placé sur un autre rang : le choisir l'échange de place.
    elsewhere: m.id !== props.initial?.id && props.selected.includes(m.id),
  }))
})
const adviceId = computed(() => ordered.value.find(r => !r.busy)?.mon.id)

function pick(mon: DexShlagemon) {
  emit('select', mon)
  open.value = false
}

// Glisser vers le bas sur l'en-tête pour fermer (mobile).
const dragY = ref(0)
const dragging = ref(false)
let startY = 0
function onPointerDown(event: PointerEvent) {
  if (event.pointerType === 'mouse')
    return
  dragging.value = true
  startY = event.clientY
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function onPointerMove(event: PointerEvent) {
  if (dragging.value)
    dragY.value = Math.max(0, event.clientY - startY)
}
function onPointerEnd() {
  if (!dragging.value)
    return
  dragging.value = false
  const close = dragY.value > 90
  dragY.value = 0
  if (close)
    open.value = false
}
watch(open, () => {
  dragY.value = 0
  dragging.value = false
})
</script>

<template>
  <UiModal
    v-model="open"
    class="arena-pick-dialog"
    content-padding="none"
    no-close-button
    :aria-labelledby="`${uid}-title`"
  >
    <div
      class="flex flex-col"
      :class="dragging ? '' : 'transition-transform duration-200'"
      :style="{ transform: dragY ? `translateY(${dragY}px)` : undefined }"
    >
      <div
        class="touch-none select-none"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerEnd"
        @pointercancel="onPointerEnd"
      >
        <div class="flex justify-center pt-2 sm:hidden" aria-hidden="true">
          <span class="h-1 w-10 rounded-full bg-gray-300 dark:bg-white/20" />
        </div>
        <div class="flex items-center justify-between gap-3 px-4 pb-1 pt-2 sm:pt-4">
          <div class="min-w-0">
            <h2 :id="`${uid}-title`" class="truncate text-lg font-bold">
              {{ t('components.arena.SelectionModal.title', { n: rank || 1, name: t(mon.base.name) }) }}
            </h2>
            <p class="text-xs text-gray-600 dark:text-gray-300">
              {{ t('components.arena.SelectionModal.hint') }}
            </p>
          </div>
          <button
            type="button"
            class="h-11 w-11 flex flex-none items-center justify-center rounded-xl text-xl outline-none hover:bg-gray-100 focus-visible:ring-2 dark:hover:bg-white/10"
            :aria-label="t('components.arena.SelectionModal.close')"
            @pointerdown.stop
            @click="open = false"
          >
            <span class="i-carbon-close" aria-hidden="true" />
          </button>
        </div>
      </div>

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

      <ul class="pick-list tiny-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <li v-for="row in ordered" :key="row.mon.id">
          <button
            type="button"
            class="pick-row"
            :class="{ 'is-current': row.mon.id === initial?.id, 'is-busy': row.busy }"
            :disabled="row.busy"
            @click="pick(row.mon)"
          >
            <span class="h-12 w-12 flex-none">
              <ShlagemonImage :id="row.mon.base.id" :alt="t(row.mon.base.name)" :shiny="row.mon.isShiny" class="h-full w-full object-contain" />
            </span>
            <span class="min-w-0 flex-1 text-left">
              <span class="flex items-center gap-2">
                <span class="truncate font-bold" :class="{ 'shiny-text': row.mon.isShiny }">{{ t(row.mon.base.name) }}</span>
                <span class="flex-none text-xs text-gray-600 dark:text-gray-300">{{ t('components.arena.SelectionModal.level', { n: row.mon.lvl }) }}</span>
              </span>
              <span class="mt-1 flex flex-wrap items-center gap-1.5">
                <span v-if="row.busy" class="note">{{ t('components.arena.SelectionModal.busy') }}</span>
                <span v-else-if="row.mon.id === initial?.id" class="note">{{ t('components.arena.SelectionModal.current') }}</span>
                <span v-else-if="row.elsewhere" class="note">{{ t('components.arena.SelectionModal.elsewhere') }}</span>
                <span v-else-if="row.mon.id === adviceId && sort === 'advice'" class="note is-advice">{{ t('components.arena.SelectionModal.advice') }}</span>
              </span>
            </span>
            <span class="flex flex-none items-center gap-1.5" @click.stop>
              <ShlagemonTypeIcon v-for="type in row.mon.base.types" :key="type.id" :value="type" size="lg" />
            </span>
            <ArenaMatchupBadge :kind="row.kind" compact class="flex-none" />
          </button>
        </li>
      </ul>
    </div>
  </UiModal>
</template>

<style>
/* Mobile : feuille ancrée en bas. ≥ 640 px : modale centrée plus large. */
.arena-pick-dialog {
  max-width: none !important;
  width: 100% !important;
  min-height: 0 !important;
  max-height: 92dvh !important;
  margin: auto 0 0 0 !important;
  animation: type-sheet-in 0.25s ease forwards !important;
}
.arena-pick-dialog.closing {
  animation: type-sheet-out 0.2s ease forwards !important;
}
.arena-pick-dialog .modal-content {
  height: auto !important;
  max-height: 92dvh;
  border-radius: 1.5rem 1.5rem 0 0 !important;
  box-shadow: none !important;
}
@media (min-width: 640px) {
  .arena-pick-dialog {
    max-width: 34rem !important;
    margin: auto !important;
    animation: fade-in 0.2s ease forwards !important;
  }
  .arena-pick-dialog.closing {
    animation: fade-out 0.2s ease forwards !important;
  }
  .arena-pick-dialog .modal-content {
    border-radius: 1.25rem !important;
    max-height: 88dvh;
  }
}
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
.arena-pick-dialog .note.is-advice {
  background: rgb(var(--brand-solid) / 0.16);
  color: rgb(var(--brand-ink));
}
</style>
