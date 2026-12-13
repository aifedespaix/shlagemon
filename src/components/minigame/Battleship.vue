<script setup lang="ts">
import type { BattleshipLog } from '~/composables/useBattleship'
import { afidaTourments } from '~/data/characters/afida-tourments'
import { anchorFor, canPlace, cellName, shipCells } from '~/utils/battleship'

/**
 * Bataille navale : placement de la flotte (glisser-déposer, rotation, hasard)
 * puis duel au tour par tour contre Afida Tourments, le tout dans un seul écran.
 */
const emit = defineEmits<{
  (e: 'win'): void
  (e: 'lose'): void
}>()

const { t } = useI18n()
const game = useBattleship((win) => {
  if (win)
    emit('win')
  else
    emit('lose')
})
const {
  phase,
  turn,
  playerShips,
  enemyShips,
  playerShots,
  enemyShots,
  selectedId,
  unplacedIds,
  ready,
  log,
  lastShot,
  lengths,
} = game

interface BoardApi { cellAt: (x: number, y: number) => number | null }
const placeBoard = ref<BoardApi | null>(null)
const coarse = useMediaQuery('(pointer: coarse)')

/** Glissement en cours (depuis le dock ou depuis un bateau posé). */
interface Drag {
  id: number
  grab: number
  fromBoard: boolean
  moved: boolean
  startX: number
  startY: number
  hover: number | null
}
const drag = ref<Drag | null>(null)
const hoverCell = ref<number | null>(null)
const lastGrabbed = ref<number | null>(null)
const invalid = ref(false)
const { start: clearInvalid } = useTimeoutFn(() => {
  invalid.value = false
}, 380, { immediate: false })

function flagInvalid() {
  invalid.value = true
  clearInvalid()
}

function startDrag(id: number, grab: number, event: PointerEvent, fromBoard: boolean) {
  if (event.button > 0)
    return
  lastGrabbed.value = id
  drag.value = {
    id,
    grab,
    fromBoard,
    moved: false,
    startX: event.clientX,
    startY: event.clientY,
    hover: null,
  }
}

useEventListener(window, 'pointermove', (e: PointerEvent) => {
  const d = drag.value
  if (!d)
    return
  if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 6)
    d.moved = true
  if (d.moved)
    d.hover = placeBoard.value?.cellAt(e.clientX, e.clientY) ?? null
})

function endDrag() {
  const d = drag.value
  drag.value = null
  if (!d)
    return
  if (d.moved) {
    if (d.hover !== null) {
      if (!game.placeAt(d.id, d.hover, game.isVertical(d.id), d.grab))
        flagInvalid()
    }
    else if (d.fromBoard) {
      game.unplace(d.id)
    }
    return
  }
  if (d.fromBoard) {
    if (!game.rotate(d.id))
      flagInvalid()
  }
  else {
    selectedId.value = selectedId.value === d.id
      ? null
      : d.id
  }
}
useEventListener(window, 'pointerup', endDrag)
useEventListener(window, 'pointercancel', () => {
  drag.value = null
})

useEventListener(window, 'keydown', (e: KeyboardEvent) => {
  if (phase.value !== 'placing' || e.ctrlKey || e.metaKey || e.altKey)
    return
  if (e.key.toLowerCase() === 'r') {
    const id = selectedId.value ?? lastGrabbed.value
    if (id !== null && !game.rotate(id))
      flagInvalid()
  }
})

function onBoardCell(idx: number) {
  if (phase.value !== 'placing' || selectedId.value === null)
    return
  if (!game.placeAt(selectedId.value, idx))
    flagInvalid()
}

/** Aperçu : pendant un glissement, ou au survol d'une case avec un bateau choisi. */
const ghost = computed(() => {
  if (phase.value !== 'placing')
    return null
  const d = drag.value
  const dragging = !!d?.moved
  const id = dragging ? d!.id : selectedId.value
  const idx = dragging ? d!.hover : hoverCell.value
  if (id === null || id === undefined || idx === null)
    return null
  const vertical = game.isVertical(id)
  const length = lengths[id]
  const { row, col } = anchorFor(idx, length, vertical, dragging ? d!.grab : 0)
  const ship = { id, length, row, col, vertical }
  return {
    cells: shipCells(ship),
    valid: canPlace(playerShips.value, ship, id),
  }
})

const rotateId = computed(() => selectedId.value ?? lastGrabbed.value)

/** Dock : bateaux restants, du plus long au plus court. */
const dockShips = computed(() => unplacedIds.value
  .map(id => ({ id, length: lengths[id] }))
  .sort((a, b) => b.length - a.length))

const enemyName = afidaTourments.name

const shotsText = computed(() => t('components.minigame.Battleship.shots', {
  n: game.shotsFired.value,
  hit: game.shotsHit.value,
}))

function logText(entry: BattleshipLog) {
  const verb = entry.result === 'miss'
    ? t('components.minigame.Battleship.miss')
    : entry.result === 'hit'
      ? t('components.minigame.Battleship.hit')
      : t('components.minigame.Battleship.sunkLen', { n: entry.length ?? 0 })
  return `${cellName(entry.idx)} · ${verb}`
}

const statusText = computed(() => {
  if (phase.value === 'over') {
    return game.won.value
      ? t('components.minigame.Battleship.victory')
      : t('components.minigame.Battleship.defeat')
  }
  return turn.value === 'player'
    ? t('components.minigame.Battleship.yourTurn')
    : t('components.minigame.Battleship.enemyTurn')
})

const liveText = computed(() => log.value[0]
  ? `${log.value[0].side === 'player'
    ? t('components.minigame.Battleship.logPlayer')
    : t('components.minigame.Battleship.logEnemy')} ${logText(log.value[0])}`
  : '')

const enemyLast = computed(() => lastShot.value?.side === 'player'
  ? lastShot.value.idx
  : null)
const playerLast = computed(() => lastShot.value?.side === 'ai'
  ? lastShot.value.idx
  : null)

function chipOrientationVertical(id: number) {
  return game.isVertical(id)
}
</script>

<template>
  <div class="bs-root">
    <!-- ============ PLACEMENT ============ -->
    <div v-if="phase === 'placing'" class="bs-layout bs-layout--place">
      <section class="bs-board-slot" :class="{ 'bs-shake': invalid }">
        <MinigameBattleshipBoard
          ref="placeBoard"
          :ships="playerShips"
          :shots="playerShots"
          reveal="all"
          interactive
          placing
          :ghost="ghost"
          :dragging-id="drag?.moved && drag.fromBoard ? drag.id : null"
          :label="t('components.minigame.Battleship.ownBoard')"
          @cell="onBoardCell"
          @hover="hoverCell = $event"
          @grab="startDrag($event.ship.id, $event.segment, $event.event, true)"
        />
      </section>

      <aside class="bs-dock">
        <h3 class="bs-dock__title">
          {{ t('components.minigame.Battleship.placeTitle') }}
        </h3>
        <p class="bs-dock__hint">
          {{ coarse ? t('components.minigame.Battleship.placeHintTouch') : t('components.minigame.Battleship.placeHintDesktop') }}
        </p>

        <ul class="bs-tray" :aria-label="t('components.minigame.Battleship.dock')">
          <li v-for="s in dockShips" :key="s.id">
            <button
              type="button"
              class="bs-chip"
              :class="{
                'bs-chip--on': selectedId === s.id,
                'bs-chip--vertical': chipOrientationVertical(s.id),
                'bs-chip--drag': drag?.id === s.id && drag.moved && !drag.fromBoard,
              }"
              :aria-pressed="selectedId === s.id"
              :aria-label="t('components.minigame.Battleship.shipChip', { n: s.length })"
              @pointerdown="startDrag(s.id, 0, $event, false)"
              @keydown.enter.prevent="selectedId = selectedId === s.id ? null : s.id"
              @keydown.space.prevent="selectedId = selectedId === s.id ? null : s.id"
            >
              <span v-for="n in s.length" :key="n" class="bs-chip__seg" />
            </button>
          </li>
          <li v-if="!dockShips.length" class="bs-tray__done">
            {{ t('components.minigame.Battleship.dockEmpty') }}
          </li>
        </ul>

        <div class="bs-actions">
          <UiButton
            v-tooltip="t('components.minigame.Battleship.rotate')"
            variant="tonal"
            tone="neutral"
            size="sm"
            native-type="button"
            :disabled="rotateId === null"
            @click="rotateId !== null && !game.rotate(rotateId) && flagInvalid()"
          >
            <span class="i-mdi:rotate-right mr-1" aria-hidden="true" />{{ t('components.minigame.Battleship.rotate') }}
          </UiButton>
          <UiButton variant="tonal" tone="neutral" size="sm" native-type="button" @click="game.randomize()">
            <span class="i-mdi:dice-5 mr-1" aria-hidden="true" />{{ t('components.minigame.Battleship.random') }}
          </UiButton>
          <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" :disabled="!playerShips.length" @click="game.clear()">
            {{ t('components.minigame.Battleship.clear') }}
          </UiButton>
        </div>
        <UiButton
          variant="plain"
          tone="brand"
          size="md"
          native-type="button"
          block
          :disabled="!ready"
          @click="game.start()"
        >
          <span class="i-mdi:target mr-1" aria-hidden="true" />{{ t('components.minigame.Battleship.launch') }}
        </UiButton>
      </aside>
    </div>

    <!-- ============ BATAILLE ============ -->
    <div v-else class="bs-layout bs-layout--battle" :class="{ 'bs-turn-ai': turn === 'ai' && phase === 'battle' }">
      <section class="bs-own">
        <MinigameBattleshipBoard
          :ships="playerShips"
          :shots="playerShots"
          reveal="all"
          :last="playerLast"
          :label="t('components.minigame.Battleship.ownBoard')"
        />
      </section>

      <aside class="bs-info">
        <p
          class="bs-status"
          :class="{
            'bs-status--win': phase === 'over' && game.won.value,
            'bs-status--lose': phase === 'over' && !game.won.value,
          }"
        >
          <span class="bs-status__dot" aria-hidden="true" />
          <span>{{ statusText }}</span>
          <span v-if="turn === 'ai' && phase === 'battle'" class="bs-dots" aria-hidden="true"><i /><i /><i /></span>
        </p>
        <div class="bs-fleets">
          <div class="bs-fleets__row">
            <span class="bs-fleets__who">{{ t('components.minigame.Battleship.you') }}</span>
            <MinigameBattleshipFleet :ships="playerShips" :shots="playerShots" detail />
          </div>
          <div class="bs-fleets__row">
            <span class="bs-fleets__who">{{ enemyName }}</span>
            <MinigameBattleshipFleet :ships="enemyShips" :shots="enemyShots" />
          </div>
        </div>
        <ul class="bs-log" aria-hidden="true">
          <li
            v-for="entry in log.slice(0, 3)"
            :key="entry.id"
            class="bs-log__item"
            :class="[`bs-log__item--${entry.side}`, `bs-log__item--${entry.result}`]"
          >
            <b>{{ entry.side === 'player' ? t('components.minigame.Battleship.logPlayer') : t('components.minigame.Battleship.logEnemy') }}</b>
            {{ logText(entry) }}
          </li>
        </ul>
        <p class="bs-shots">
          {{ shotsText }}
        </p>
        <p class="sr-only" aria-live="polite">
          {{ liveText }}
        </p>
      </aside>

      <section class="bs-enemy">
        <MinigameBattleshipBoard
          :ships="enemyShips"
          :shots="enemyShots"
          :reveal="phase === 'over' && !game.won.value ? 'end' : 'sunk'"
          :interactive="phase === 'battle' && turn === 'player'"
          :last="enemyLast"
          :label="t('components.minigame.Battleship.enemyBoard', { name: enemyName })"
          @cell="game.fire"
        />
      </section>
    </div>
  </div>
</template>

<style scoped>
.bs-root {
  --bs-ink: #0f172a;
  --bs-muted: #64748b;
  --bs-card: rgb(255 255 255 / 0.7);
  --bs-edge: rgb(148 163 184 / 0.4);
  flex: 1;
  min-block-size: 0;
  inline-size: 100%;
  container-type: size;
  color: var(--bs-ink);
}
:global(.dark .bs-root) {
  --bs-ink: #e2e8f0;
  --bs-muted: #94a3b8;
  --bs-card: rgb(15 23 42 / 0.55);
  --bs-edge: rgb(100 116 139 / 0.45);
}

.bs-layout {
  display: grid;
  inline-size: 100cqi;
  block-size: 100cqb;
  gap: 0.5rem;
  align-content: center;
  justify-content: center;
  padding: 0 0.25rem;
  box-sizing: border-box;
}

/* ---------- Bataille : portrait (mini-grille + infos, puis grille ennemie) ---------- */
.bs-layout--battle {
  --bs-big: min(calc(100cqi - 0.5rem), calc(100cqb - 7.75rem));
  --bs-mini: 6.75rem;
  grid-template-columns: var(--bs-mini) minmax(0, 1fr);
  grid-template-rows: auto auto;
  grid-template-areas: 'own info' 'enemy enemy';
  justify-content: stretch;
  align-content: center;
  max-inline-size: 30rem;
  margin-inline: auto;
}
.bs-own {
  grid-area: own;
  --bs: var(--bs-mini);
}
.bs-info {
  grid-area: info;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  justify-content: space-between;
}
.bs-enemy {
  grid-area: enemy;
  display: flex;
  justify-content: center;
  --bs: var(--bs-big);
}

/* ---------- Bataille : paysage / PC (deux grilles côte à côte) ---------- */
@container (min-aspect-ratio: 6/5) {
  .bs-layout--battle {
    --bs-big: min(calc((100cqi - 1.5rem) / 2), calc(100cqb - 6.25rem));
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto auto;
    grid-template-areas: 'info info' 'own enemy';
    max-inline-size: none;
    justify-content: center;
    align-content: center;
  }
  .bs-own {
    display: flex;
    justify-content: center;
    --bs: var(--bs-big);
  }
  .bs-info {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: 'status fleets' 'log fleets' 'shots fleets';
    align-items: center;
    column-gap: 1rem;
  }
  .bs-status {
    grid-area: status;
  }
  .bs-fleets {
    grid-area: fleets;
  }
  .bs-log {
    grid-area: log;
  }
  .bs-shots {
    grid-area: shots;
  }
}

.bs-status {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0;
  font-weight: 700;
  font-size: 0.95rem;
  line-height: 1.2;
}
.bs-status__dot {
  flex: none;
  inline-size: 0.6rem;
  block-size: 0.6rem;
  border-radius: 50%;
  background: rgb(var(--brand-500));
  box-shadow: 0 0 0 3px rgb(var(--brand-500) / 0.25);
}
.bs-turn-ai .bs-status__dot {
  background: #ef4444;
  box-shadow: 0 0 0 3px rgb(239 68 68 / 0.25);
}
.bs-status--win .bs-status__dot {
  background: #22c55e;
  box-shadow: 0 0 0 3px rgb(34 197 94 / 0.3);
}
.bs-status--lose .bs-status__dot {
  background: #64748b;
}
.bs-dots {
  display: inline-flex;
  gap: 2px;
}
.bs-dots i {
  inline-size: 4px;
  block-size: 4px;
  border-radius: 50%;
  background: currentcolor;
  animation: bs-dot 1s ease-in-out infinite;
}
.bs-dots i:nth-child(2) {
  animation-delay: 0.15s;
}
.bs-dots i:nth-child(3) {
  animation-delay: 0.3s;
}

.bs-fleets {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.bs-fleets__row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-inline-size: 0;
}
.bs-fleets__who {
  flex: none;
  min-inline-size: 2.4rem;
  max-inline-size: 4.2rem;
  overflow: hidden;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--bs-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bs-log {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
  min-block-size: 1.15rem;
  max-block-size: 1.15rem;
  overflow: hidden;
}
.bs-log__item {
  padding: 0 0.4rem;
  border-radius: 999px;
  background: var(--bs-card);
  box-shadow: inset 0 0 0 1px var(--bs-edge);
  font-size: 0.65rem;
  line-height: 1.15rem;
  white-space: nowrap;
  animation: bs-in 0.25s ease-out;
}
.bs-log__item--hit,
.bs-log__item--sunk {
  color: #dc2626;
}
:global(.dark .bs-log__item--hit),
:global(.dark .bs-log__item--sunk) {
  color: #f87171;
}
.bs-shots {
  margin: 0;
  font-size: 0.65rem;
  color: var(--bs-muted);
}

/* ---------- Placement ---------- */
.bs-layout--place {
  --bs-big: min(calc(100cqi - 0.5rem), calc(100cqb - 12.25rem));
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto auto;
  max-inline-size: 30rem;
  margin-inline: auto;
  justify-items: center;
  align-content: center;
}
.bs-board-slot {
  --bs: var(--bs-big);
  display: flex;
  justify-content: center;
}
.bs-dock {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  inline-size: 100%;
  min-inline-size: 0;
}
.bs-dock__title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 800;
}
.bs-dock__hint {
  display: none;
  margin: 0;
  font-size: 0.72rem;
  line-height: 1.3;
  color: var(--bs-muted);
}
.bs-tray {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  min-block-size: 2.25rem;
  list-style: none;
}
.bs-tray__done {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--bs-muted);
}
.bs-chip {
  display: flex;
  gap: 2px;
  padding: 4px;
  border: 0;
  border-radius: 999px;
  background: var(--bs-card);
  box-shadow: inset 0 0 0 1.5px var(--bs-edge);
  cursor: grab;
  touch-action: none;
  transition:
    box-shadow 0.15s,
    transform 0.15s,
    opacity 0.15s;
}
.bs-chip:hover {
  transform: translateY(-1px);
}
.bs-chip:focus-visible,
.bs-chip--on {
  outline: none;
  box-shadow: 0 0 0 2px rgb(var(--brand-500));
}
.bs-chip--drag {
  opacity: 0.35;
}
.bs-chip__seg {
  inline-size: 1.15rem;
  block-size: 1.5rem;
  border-radius: 999px;
  background: #475569;
}
:global(.dark .bs-chip__seg) {
  background: #94a3b8;
}
.bs-chip--vertical {
  flex-direction: column;
}
.bs-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

@container (min-aspect-ratio: 6/5) {
  .bs-layout--place {
    --bs-big: min(calc(100cqi - 17rem), calc(100cqb - 0.5rem));
    grid-template-columns: auto 15rem;
    grid-template-rows: auto;
    max-inline-size: none;
    justify-items: stretch;
    justify-content: center;
    align-content: center;
    gap: 1.25rem;
  }
  .bs-dock__hint {
    display: block;
  }
}
/* Place pour l'aide quand la hauteur le permet (portrait spacieux). */
@container (min-height: 34rem) and (max-aspect-ratio: 6/5) {
  .bs-layout--place {
    --bs-big: min(100cqi, calc(100cqb - 15rem));
  }
  .bs-dock__hint {
    display: block;
  }
}

.bs-shake {
  animation: bs-shake 0.35s ease-in-out;
}

@keyframes bs-dot {
  50% {
    transform: translateY(-3px);
    opacity: 0.4;
  }
}
@keyframes bs-in {
  from {
    transform: translateY(4px) scale(0.9);
    opacity: 0;
  }
}
@keyframes bs-shake {
  20%,
  60% {
    transform: translateX(-5px);
  }
  40%,
  80% {
    transform: translateX(5px);
  }
}
</style>
