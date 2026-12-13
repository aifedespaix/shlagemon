<script setup lang="ts">
const emit = defineEmits(['win', 'lose', 'draw'])
const { t } = useI18n()

const { board, turn, finished, winningCells, lastMove, reset, play } = useConnectFour()

/** Colonnes entières du plateau : 0 et dernière restent hors du cadre. */
const LEFT_GHOST_COL = 0
const RIGHT_GHOST_COL = COLS - 1
const RESULT_DELAY_MS = 1300

/** Colonnes visibles (le cadre du plateau) : 1 … COLS - 2. */
const visibleCols = Array.from({ length: COLS - 2 }, (_, i) => i + 1)

const hoverCol = ref<number | null>(null)
const focusCol = ref<number | null>(null)
const announce = ref('')

const previewCol = computed(() => {
  if (finished.value || turn.value !== 'player')
    return null
  return hoverCol.value ?? focusCol.value
})

const winner = computed(() => winningCells.value.length
  ? board.value[winningCells.value[0]]
  : null)
const draw = computed(() => finished.value && !winningCells.value.length)

function colFull(col: number) {
  return !!board.value[col]
}

function canPlay(col: number) {
  return !finished.value && turn.value === 'player' && !colFull(col)
}

function onVisibleColumn(col: number) {
  if (!canPlay(col))
    return
  play(col)
  announce.value = t('components.minigame.ConnectFour.played', { n: col })
}

/**
 * Colonnes de bord : acceptées par la logique, mais ni bouton, ni focus, ni
 * survol, ni aria. C'est le passage secret du jeu, il ne doit rien révéler.
 */
function onEdge(col: number) {
  if (!canPlay(col))
    return
  play(col)
  announce.value = t('components.minigame.ConnectFour.playedOther')
}

watch(lastMove, (idx) => {
  if (idx !== null && board.value[idx] === 'ai')
    announce.value = t('components.minigame.ConnectFour.aiPlayed', { n: idx % COLS })
})

watch(winningCells, (cells) => {
  if (!cells.length)
    return
  const win = board.value[cells[0]] === 'player'
  announce.value = t(win ? 'components.minigame.ConnectFour.won' : 'components.minigame.ConnectFour.lost')
  useTimeoutFn(() => emit(win ? 'win' : 'lose'), RESULT_DELAY_MS)
})

watch(finished, (f) => {
  if (f && !winningCells.value.length) {
    announce.value = t('components.minigame.ConnectFour.draw')
    useTimeoutFn(() => emit('draw'), RESULT_DELAY_MS - 300)
  }
})

const status = computed(() => {
  if (draw.value)
    return t('components.minigame.ConnectFour.draw')
  if (winner.value) {
    return t(winner.value === 'player'
      ? 'components.minigame.ConnectFour.won'
      : 'components.minigame.ConnectFour.lost')
  }
  return t(turn.value === 'player'
    ? 'components.minigame.ConnectFour.yourTurn'
    : 'components.minigame.ConnectFour.thinking')
})

const grid = ref<HTMLElement | null>(null)
function onKeydown(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey)
    return
  const digit = Number(e.key)
  if (digit >= 1 && digit <= COLS - 2) {
    e.preventDefault()
    onVisibleColumn(digit)
    return
  }
  const d = e.key === 'ArrowLeft'
    ? -1
    : e.key === 'ArrowRight'
      ? 1
      : 0
  if (!d)
    return
  const current = Number((document.activeElement as HTMLElement | null)?.dataset.col)
  const next = current + d
  if (Number.isNaN(current) || next < 1 || next > COLS - 2)
    return
  e.preventDefault()
  grid.value?.querySelector<HTMLElement>(`[data-col="${next}"]`)?.focus()
}

onMounted(reset)
</script>

<template>
  <div class="c4 h-full min-h-0 w-full flex flex-1 flex-col select-none items-center gap-2 p-2">
    <div class="max-w-md w-full flex shrink-0 items-center justify-between gap-2 text-sm font-bold">
      <div
        class="c4-chip"
        :class="turn === 'player' && !finished ? 'c4-chip-active text-brand-ink' : 'opacity-60'"
      >
        <span class="c4-dot bg-brand" aria-hidden="true" />
        {{ t('components.minigame.ConnectFour.you') }}
      </div>
      <div class="min-w-0 flex-1 truncate text-center text-xs text-gray-600 font-medium dark:text-gray-300" aria-hidden="true">
        {{ status }}
      </div>
      <div
        class="c4-chip"
        :class="turn === 'ai' && !finished ? 'c4-chip-active text-amber-600 dark:text-amber-400' : 'opacity-60'"
      >
        {{ t('components.minigame.ConnectFour.opponent') }}
        <span class="c4-dot bg-amber-400" aria-hidden="true" />
      </div>
    </div>
    <span class="sr-only" role="status" aria-live="polite">{{ announce }}</span>

    <div class="c4-stage min-h-0 w-full flex-1">
      <div
        ref="grid"
        class="c4-grid"
        role="group"
        :aria-label="t('components.minigame.ConnectFour.board')"
        :style="{ '--cols': COLS, '--rows': ROWS + 1 }"
        @keydown="onKeydown"
      >
        <!-- Jetons : sous le cadre, pour tomber à travers les trous -->
        <div
          v-for="(cell, i) in board"
          v-show="cell"
          :key="`d${i}`"
          class="c4-slot"
          :class="[
            lastMove === i ? 'c4-drop' : '',
            winningCells.includes(i) ? 'c4-win' : '',
          ]"
          :style="{
            '--c': i % COLS,
            '--r': Math.floor(i / COLS) + 1,
            '--rows-fall': Math.floor(i / COLS) + 1,
          }"
          aria-hidden="true"
        >
          <span class="c4-disc" :class="cell === 'player' ? 'bg-brand' : 'bg-amber-400'" />
        </div>

        <!-- Jeton d'aperçu au-dessus de la colonne survolée -->
        <div
          v-if="previewCol !== null"
          class="c4-slot c4-preview"
          :style="{ '--c': previewCol, '--r': 0 }"
          aria-hidden="true"
        >
          <span class="c4-disc bg-brand" />
        </div>

        <!-- Cadre du plateau percé de 7×6 trous -->
        <div class="c4-frame" aria-hidden="true" />

        <!-- Colonnes jouables : de vrais boutons, accessibles -->
        <button
          v-for="col in visibleCols"
          :key="col"
          type="button"
          class="c4-col"
          :class="canPlay(col) ? 'c4-col-free' : ''"
          :data-col="col"
          :style="{ '--c': col }"
          :aria-label="colFull(col) ? t('components.minigame.ConnectFour.columnFull', { n: col }) : t('components.minigame.ConnectFour.column', { n: col })"
          :aria-disabled="!canPlay(col)"
          @click="onVisibleColumn(col)"
          @mouseenter="hoverCol = col"
          @mouseleave="hoverCol = null"
          @focus="focusCol = col"
          @blur="focusCol = null"
        />

        <!-- Colonnes de bord : zones neutres, hors cadre -->
        <div
          class="c4-edge"
          :style="{ '--c': LEFT_GHOST_COL }"
          aria-hidden="true"
          @click="onEdge(LEFT_GHOST_COL)"
        />
        <div
          class="c4-edge"
          :style="{ '--c': RIGHT_GHOST_COL }"
          aria-hidden="true"
          @click="onEdge(RIGHT_GHOST_COL)"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.c4 {
  -webkit-tap-highlight-color: transparent;
}

.c4-chip {
  @apply flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-all duration-200;
}

.c4-chip-active {
  background: rgb(var(--brand-solid) / 0.14);
  box-shadow: inset 0 0 0 1.5px currentColor;
}

.c4-dot {
  display: inline-block;
  width: 0.9rem;
  height: 0.9rem;
  border-radius: 9999px;
}

.c4-stage {
  container-type: size;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 9 colonnes × (6 rangées + 1 de plateau d'aperçu) : toutes les cases sont carrées. */
.c4-grid {
  position: relative;
  aspect-ratio: calc(var(--cols) / var(--rows));
  width: min(100cqw, 100cqh * var(--cols) / var(--rows));
}

.c4-slot,
.c4-col,
.c4-edge {
  position: absolute;
  left: calc(var(--c) * 100% / var(--cols));
  width: calc(100% / var(--cols));
}

.c4-slot {
  top: calc(var(--r) * 100% / var(--rows));
  height: calc(100% / var(--rows));
  pointer-events: none;
}

.c4-disc {
  position: absolute;
  inset: 9%;
  border-radius: 9999px;
}

.c4-preview {
  opacity: 0.45;
}

.c4-frame {
  position: absolute;
  left: calc(100% / var(--cols));
  width: calc(100% * (var(--cols) - 2) / var(--cols));
  top: calc(100% / var(--rows));
  bottom: 0;
  border-radius: 0.75rem;
  pointer-events: none;
  @apply bg-slate-500 dark:bg-slate-600;
  --hole: radial-gradient(circle closest-side, transparent 80%, #000 82%);
  -webkit-mask-image: var(--hole);
  mask-image: var(--hole);
  -webkit-mask-size: calc(100% / (var(--cols) - 2)) calc(100% / (var(--rows) - 1));
  mask-size: calc(100% / (var(--cols) - 2)) calc(100% / (var(--rows) - 1));
}

.c4-col {
  top: 0;
  bottom: 0;
  border: 0;
  background: transparent;
  cursor: default;
  outline: none;
  border-radius: 0.5rem;
}

.c4-col-free {
  cursor: pointer;
}

@media (hover: hover) {
  .c4-col-free:hover {
    background: rgb(var(--brand-solid) / 0.1);
  }
}

.c4-col:focus-visible {
  box-shadow: inset 0 0 0 3px rgb(var(--brand-solid));
}

.c4-edge {
  top: 0;
  bottom: 0;
  cursor: default;
}

/* Chute avec un petit rebond ; plus la rangée est basse, plus c'est long. */
.c4-drop {
  animation: c4-fall calc(0.22s + var(--rows-fall) * 0.06s) cubic-bezier(0.5, 0, 0.9, 0.6);
}

@keyframes c4-fall {
  0% {
    transform: translateY(calc(var(--rows-fall) * -100%));
  }
  72% {
    transform: translateY(0);
    animation-timing-function: ease-out;
  }
  86% {
    transform: translateY(-9%);
    animation-timing-function: ease-in;
  }
  100% {
    transform: translateY(0);
  }
}

.c4-win .c4-disc {
  animation: c4-pulse 0.9s ease-in-out infinite;
  box-shadow: inset 0 0 0 0.25rem rgb(255 255 255 / 0.8);
}

@keyframes c4-pulse {
  50% {
    transform: scale(1.1);
  }
}
</style>
