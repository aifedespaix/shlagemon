<script setup lang="ts">
import type { PlacedShip, ShotState } from '~/utils/battleship'
import { BOARD_SIZE, cellIndex, cellName, cellPos, isSunk } from '~/utils/battleship'

/**
 * Une grille de bataille navale : eau, bateaux (posés en surimpression pour
 * rester alignés sur les cases), tirs et prévisualisation de placement.
 * La taille vient de la variable CSS `--bs` posée par le parent.
 */
interface Props {
  /** Bateaux de cette grille. */
  ships: readonly PlacedShip[]
  /** Tirs reçus, une entrée par case. */
  shots: readonly ShotState[]
  /** Qui est visible : tout (sa flotte), seulement les coulés (l'ennemi), ou tout en fin de partie perdue. */
  reveal?: 'all' | 'sunk' | 'end'
  /** Les cases réagissent au clic, au survol et au clavier. */
  interactive?: boolean
  /** Dernière case visée (anneau de visée). */
  last?: number | null
  /** Aperçu d'un bateau en cours de placement. */
  ghost?: { cells: readonly number[], valid: boolean } | null
  /** Mode placement : les bateaux se saisissent pour être déplacés. */
  placing?: boolean
  /** Bateau en cours de glissement (estompé). */
  draggingId?: number | null
  /** Libellé accessible de la grille. */
  label: string
}

const props = withDefaults(defineProps<Props>(), {
  reveal: 'sunk',
  interactive: false,
  last: null,
  ghost: null,
  placing: false,
  draggingId: null,
})

const emit = defineEmits<{
  (e: 'cell', idx: number): void
  (e: 'hover', idx: number | null): void
  (e: 'grab', payload: { ship: PlacedShip, segment: number, event: PointerEvent }): void
}>()

const { t } = useI18n()
const grid = ref<HTMLElement | null>(null)
const cursor = ref(Math.floor((BOARD_SIZE * BOARD_SIZE) / 2))
const cells = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, i) => i)
const ghostSet = computed(() => new Set(props.ghost?.cells ?? []))

/** Bateaux à dessiner, avec leur rendu. */
const drawn = computed(() => props.ships
  .map(ship => ({
    ship,
    sunk: isSunk(ship, props.shots),
  }))
  .filter(d => props.reveal === 'all' || props.reveal === 'end' || d.sunk))

function shipStyle(ship: PlacedShip) {
  const pct = 100 / BOARD_SIZE
  return {
    left: `${ship.col * pct}%`,
    top: `${ship.row * pct}%`,
    width: `${(ship.vertical ? 1 : ship.length) * pct}%`,
    height: `${(ship.vertical ? ship.length : 1) * pct}%`,
  }
}

function cellLabel(idx: number) {
  const s = props.shots[idx]
  const state = s === 'miss'
    ? t('components.minigame.battleship.Board.miss')
    : s === 'hit'
      ? t('components.minigame.battleship.Board.hit')
      : t('components.minigame.battleship.Board.free')
  return `${cellName(idx)}, ${state}`
}

/** Case sous un point de l'écran (pour le glisser-déposer), ou `null` hors grille. */
function cellAt(clientX: number, clientY: number): number | null {
  const rect = grid.value?.getBoundingClientRect()
  if (!rect)
    return null
  const col = Math.floor(((clientX - rect.left) / rect.width) * BOARD_SIZE)
  const row = Math.floor(((clientY - rect.top) / rect.height) * BOARD_SIZE)
  if (col < 0 || row < 0 || col >= BOARD_SIZE || row >= BOARD_SIZE)
    return null
  return cellIndex(row, col)
}

function onGrab(ship: PlacedShip, event: PointerEvent) {
  if (!props.placing)
    return
  const idx = cellAt(event.clientX, event.clientY)
  const { row, col } = idx === null
    ? { row: ship.row, col: ship.col }
    : cellPos(idx)
  const segment = ship.vertical
    ? row - ship.row
    : col - ship.col
  emit('grab', {
    ship,
    segment: Math.min(Math.max(segment, 0), ship.length - 1),
    event,
  })
}

const KEYS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
}

/** Déplacement du curseur aux flèches ; Entrée / Espace passent par le clic natif du bouton. */
function onKeydown(event: KeyboardEvent) {
  const delta = KEYS[event.key]
  if (!delta || !props.interactive)
    return
  event.preventDefault()
  const { row, col } = cellPos(cursor.value)
  const r = Math.min(Math.max(row + delta[0], 0), BOARD_SIZE - 1)
  const c = Math.min(Math.max(col + delta[1], 0), BOARD_SIZE - 1)
  cursor.value = cellIndex(r, c)
  grid.value?.querySelector<HTMLElement>(`[data-idx="${cursor.value}"]`)?.focus()
}

function onPick(idx: number) {
  cursor.value = idx
  emit('cell', idx)
}

defineExpose({ cellAt })
</script>

<template>
  <div
    ref="grid"
    class="bs-board"
    role="grid"
    :aria-label="props.label"
    @keydown="onKeydown"
    @pointerleave="emit('hover', null)"
  >
    <!-- Bateaux : sous les marqueurs de tirs -->
    <div
      v-for="d in drawn"
      :key="`s-${d.ship.id}`"
      class="bs-ship"
      :class="{
        'bs-ship--sunk': d.sunk,
        'bs-ship--lost': !d.sunk && props.reveal === 'end',
        'bs-ship--own': props.reveal === 'all' && !d.sunk,
        'bs-ship--grab': props.placing,
        'bs-ship--ghosted': props.draggingId === d.ship.id,
      }"
      :style="shipStyle(d.ship)"
      @pointerdown="onGrab(d.ship, $event)"
    >
      <span class="bs-ship__hull" />
    </div>

    <!-- Aperçu de placement -->
    <template v-if="props.ghost">
      <span
        v-for="c in props.ghost.cells"
        :key="`g-${c}`"
        class="bs-ghost"
        :class="props.ghost.valid ? 'bs-ghost--ok' : 'bs-ghost--ko'"
        :style="{
          left: `${(c % BOARD_SIZE) * (100 / BOARD_SIZE)}%`,
          top: `${Math.floor(c / BOARD_SIZE) * (100 / BOARD_SIZE)}%`,
        }"
      />
    </template>

    <!-- Cases -->
    <component
      :is="props.interactive ? 'button' : 'div'"
      v-for="i in cells"
      :key="i"
      :data-idx="i"
      class="bs-cell"
      :class="{
        'bs-cell--miss': props.shots[i] === 'miss',
        'bs-cell--hit': props.shots[i] === 'hit',
        'bs-cell--open': props.interactive && props.shots[i] === 'none',
        'bs-cell--ghost': ghostSet.has(i),
      }"
      role="gridcell"
      :type="props.interactive ? 'button' : undefined"
      :tabindex="props.interactive ? (cursor === i ? 0 : -1) : undefined"
      :aria-label="cellLabel(i)"
      :disabled="props.interactive && props.shots[i] !== 'none' && !props.placing ? true : undefined"
      @click="props.interactive && onPick(i)"
      @pointerenter="(e: PointerEvent) => props.interactive && e.pointerType === 'mouse' && emit('hover', i)"
      @focus="props.interactive && emit('hover', i)"
    >
      <span v-if="props.shots[i] === 'miss'" class="bs-miss" />
      <span v-else-if="props.shots[i] === 'hit'" class="bs-hit i-mdi:close-thick" />
      <span v-if="props.last === i" class="bs-aim" />
    </component>
  </div>
</template>

<style scoped>
.bs-board {
  --bs-water: #e0f2fe;
  --bs-line: #bae6fd;
  --bs-own: #475569;
  --bs-sunk: #b91c1c;
  --bs-hit: 239 68 68;
  position: relative;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  grid-template-rows: repeat(7, 1fr);
  inline-size: var(--bs, 100%);
  aspect-ratio: 1;
  flex: none;
  background: var(--bs-water);
  border-radius: 0.75rem;
  overflow: hidden;
  box-shadow: 0 0 0 2px var(--bs-line);
  touch-action: manipulation;
}
:global(.dark .bs-board) {
  --bs-water: #0c2a4a;
  --bs-line: #17406b;
  --bs-own: #94a3b8;
  --bs-sunk: #dc2626;
}

.bs-cell {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: inset 0 0 0 0.5px var(--bs-line);
  color: inherit;
  cursor: default;
  z-index: 2;
}
.bs-cell--open {
  cursor: crosshair;
  transition: background-color 0.12s;
}
.bs-cell--open:hover,
.bs-cell--open:focus-visible {
  background: rgb(var(--brand-500) / 0.28);
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: -2px;
}
.bs-cell:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: -2px;
}
.bs-cell--hit {
  background: rgb(var(--bs-hit) / 0.62);
  animation: bs-pop 0.4s cubic-bezier(0.2, 1.4, 0.4, 1);
}
.bs-hit {
  inline-size: 55%;
  block-size: 55%;
  color: #fff;
}
.bs-miss {
  inline-size: 24%;
  block-size: 24%;
  border-radius: 50%;
  background: var(--bs-line);
  filter: brightness(0.85);
}
.bs-miss::after {
  content: '';
  position: absolute;
  inset: 25%;
  border-radius: 50%;
  border: 2px solid var(--bs-line);
  filter: brightness(0.85);
  animation: bs-splash 0.6s ease-out forwards;
}
.bs-aim {
  position: absolute;
  inset: 6%;
  border: 2px solid rgb(var(--brand-ink));
  border-radius: 0.3rem;
  animation: bs-aim 1.1s ease-in-out infinite;
  pointer-events: none;
}

.bs-ship {
  position: absolute;
  z-index: 1;
  pointer-events: none;
}
.bs-ship--grab {
  pointer-events: auto;
  cursor: grab;
  touch-action: none;
  z-index: 3;
}
.bs-ship--ghosted {
  opacity: 0.35;
}
.bs-ship__hull {
  position: absolute;
  inset: calc(var(--bs, 20rem) * 0.02);
  border-radius: 999px;
  background: var(--bs-own);
  transition: background-color 0.3s;
}
.bs-ship--own .bs-ship__hull {
  box-shadow: inset 0 0 0 2px rgb(255 255 255 / 0.25);
}
.bs-ship--sunk .bs-ship__hull {
  background: var(--bs-sunk);
  animation: bs-sink 0.7s ease-out;
}
.bs-ship--lost .bs-ship__hull {
  background: transparent;
  box-shadow: inset 0 0 0 2px var(--bs-own);
  opacity: 0.8;
  animation: bs-reveal 0.5s ease-out;
}

.bs-ghost {
  position: absolute;
  inline-size: calc(100% / 7);
  block-size: calc(100% / 7);
  z-index: 3;
  pointer-events: none;
}
.bs-ghost--ok {
  background: rgb(var(--brand-500) / 0.45);
  box-shadow: inset 0 0 0 2px rgb(var(--brand-600));
}
.bs-ghost--ko {
  background: rgb(var(--bs-hit) / 0.4);
  box-shadow: inset 0 0 0 2px rgb(var(--bs-hit));
}

@keyframes bs-pop {
  0% {
    transform: scale(0.4);
    filter: brightness(2);
  }
  60% {
    transform: scale(1.18);
  }
  100% {
    transform: scale(1);
    filter: none;
  }
}
@keyframes bs-splash {
  from {
    transform: scale(0.4);
    opacity: 0.9;
  }
  to {
    transform: scale(2.6);
    opacity: 0;
  }
}
@keyframes bs-aim {
  50% {
    transform: scale(0.82);
    opacity: 0.6;
  }
}
@keyframes bs-sink {
  0% {
    transform: scale(1.12);
    filter: brightness(1.8);
  }
  100% {
    transform: scale(1);
    filter: none;
  }
}
@keyframes bs-reveal {
  from {
    opacity: 0;
  }
}
</style>
