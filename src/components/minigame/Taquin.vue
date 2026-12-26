<script setup lang="ts">
import type { PuzzleDirection } from '~/composables/useSlidingPuzzle'
import { useDirectionKeys } from '~/composables/useDirectionKeys'
import { useSlidingPuzzle } from '~/composables/useSlidingPuzzle'

const props = withDefaults(defineProps<{ difficulty?: 'easy' | 'hard' }>(), {
  difficulty: 'easy',
})
const emit = defineEmits<{ (e: 'win'): void }>()
const { t } = useI18n()

const size = computed(() => props.difficulty === 'hard'
  ? 4
  : 3)
const holeId = computed(() => size.value * size.value - 1)

const puzzle = useSlidingPuzzle(size)

// Les tuiles gardent leur identité (clé = id) : le déplacement est donc une vraie glissade.
const tiles = computed(() =>
  puzzle.tiles.value.map((id, idx) => ({ id, idx })).sort((a, b) => a.id - b.id),
)

const area = ref<HTMLElement | null>(null)
const { width, height } = useElementSize(area)
const boardSize = computed(() => Math.max(0, Math.floor(Math.min(width.value, height.value))))

const showPreview = ref(false)
const showNumbers = ref(false)
const showGuide = ref(false)
const elapsed = ref(0)
const won = ref(false)

const { start: startWinTimer, stop: stopWinTimer } = useTimeoutFn(() => emit('win'), 2400, { immediate: false })
const { start: startShuffle, stop: stopShuffle } = useTimeoutFn(async () => {
  await puzzle.shuffleBoard(50, 70)
}, 600, { immediate: false })

// Le chrono démarre au premier coup du joueur et s'arrête à la victoire.
const clock = useIntervalFn(() => {
  elapsed.value++
}, 1000, { immediate: false })

const locked = computed(() => puzzle.shuffling.value || won.value)
const formatted = computed(() => `${Math.floor(elapsed.value / 60)}:${String(elapsed.value % 60).padStart(2, '0')}`)

const guide = computed(() => showGuide.value && !locked.value
  ? puzzle.hint()
  : null)
const arrows: Record<PuzzleDirection, string> = {
  up: 'i-carbon:arrow-up',
  down: 'i-carbon:arrow-down',
  left: 'i-carbon:arrow-left',
  right: 'i-carbon:arrow-right',
}

watch(puzzle.moves, (m, old) => {
  if (m === 1 && old === 0 && !won.value)
    clock.resume()
})
watch(puzzle.solved, (v) => {
  if (!v || puzzle.shuffling.value || puzzle.moves.value === 0)
    return
  won.value = true
  clock.pause()
  showPreview.value = false
  startWinTimer()
})

function move(dir: PuzzleDirection) {
  if (!locked.value)
    puzzle.move(dir)
}
function pushTile(idx: number) {
  if (!locked.value)
    puzzle.moveTile(idx)
}
useSwipe(area, {
  threshold: 24,
  onSwipeEnd(_: Event, dir: PuzzleDirection | 'none') {
    if (dir !== 'none')
      move(dir)
  },
})
useEventListener(area, 'touchmove', (e: TouchEvent) => e.preventDefault(), { passive: false })
useDirectionKeys(move, {
  enabled: () => !locked.value,
})

function begin() {
  puzzle.reset()
  won.value = false
  showGuide.value = false
  elapsed.value = 0
  clock.pause()
  stopShuffle()
  startShuffle()
}
onMounted(begin)
watch(size, begin)
onBeforeUnmount(() => {
  stopShuffle()
  stopWinTimer()
  clock.pause()
})

function tileStyle(tile: { id: number, idx: number }) {
  const n = size.value
  const pct = 100 / n
  return {
    width: `${pct}%`,
    height: `${pct}%`,
    transform: `translate(${(tile.idx % n) * 100}%, ${Math.floor(tile.idx / n) * 100}%)`,
  }
}
function faceStyle(id: number) {
  const n = size.value
  return {
    backgroundImage: `url(${puzzle.image.value})`,
    backgroundSize: `${n * 100}% ${n * 100}%`,
    backgroundPosition: `${(id % n) * (100 / (n - 1))}% ${Math.floor(id / n) * (100 / (n - 1))}%`,
  }
}
</script>

<template>
  <div class="taquin min-h-0 w-full flex flex-1 flex-col items-center gap-2 p-1">
    <div class="w-full flex items-center justify-between gap-2" :style="{ maxWidth: `${Math.max(boardSize, 240)}px` }">
      <div class="flex items-baseline gap-3 text-sm" aria-live="off">
        <span class="stat"><b>{{ puzzle.moves.value }}</b> {{ t('components.minigame.Taquin.moves') }}</span>
        <span class="stat tabular-nums"><b>{{ formatted }}</b></span>
      </div>
      <div class="flex gap-1">
        <button
          v-tooltip="t('components.minigame.Taquin.numbers')"
          type="button"
          class="tool"
          :class="{ on: showNumbers }"
          :aria-pressed="showNumbers"
          :aria-label="t('components.minigame.Taquin.numbers')"
          @click="showNumbers = !showNumbers"
        >
          <span class="i-carbon:string-integer h-5 w-5" aria-hidden="true" />
        </button>
        <button
          v-tooltip="t('components.minigame.Taquin.hint')"
          type="button"
          class="tool"
          :class="{ on: showGuide }"
          :disabled="won"
          :aria-pressed="showGuide"
          :aria-label="t('components.minigame.Taquin.hint')"
          @click="showGuide = !showGuide"
        >
          <span class="i-carbon:idea h-5 w-5" aria-hidden="true" />
        </button>
        <button
          v-tooltip="t('components.minigame.Taquin.preview')"
          type="button"
          class="tool"
          :class="{ on: showPreview }"
          :aria-pressed="showPreview"
          :aria-label="t('components.minigame.Taquin.preview')"
          @click="showPreview = !showPreview"
        >
          <span class="i-carbon:image h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div ref="area" class="min-h-0 w-full flex flex-1 items-center justify-center">
      <div
        class="board relative"
        :class="{ shuffling: puzzle.shuffling.value, won }"
        :style="{ width: `${boardSize}px`, height: `${boardSize}px` }"
        role="group"
        :aria-label="t('components.minigame.Taquin.board', { n: size })"
      >
        <button
          v-for="tile in tiles"
          :key="tile.id"
          type="button"
          class="tile"
          :class="{
            'hole': tile.id === holeId,
            'hole-shown': tile.id === holeId && won,
            'placed': tile.idx === tile.id && !won && tile.id !== holeId,
            'hinted': tile.idx === guide?.index,
          }"
          :style="tileStyle(tile)"
          :tabindex="tile.id === holeId ? -1 : 0"
          :disabled="tile.id === holeId"
          :aria-label="t('components.minigame.Taquin.tile', { n: tile.id + 1 })"
          @click="pushTile(tile.idx)"
        >
          <span class="face" :style="faceStyle(tile.id)">
            <span v-if="showNumbers && tile.id !== holeId" class="num">{{ tile.id + 1 }}</span>
            <span v-if="guide && tile.idx === guide.index" class="arrow" :class="guide.direction" aria-hidden="true">
              <span class="h-6 w-6" :class="arrows[guide.direction]" />
            </span>
          </span>
        </button>

        <Transition name="fade">
          <div v-if="showPreview" class="preview" :style="{ backgroundImage: `url(${puzzle.image.value})` }" />
        </Transition>
        <Transition name="fade">
          <div v-if="puzzle.shuffling.value" class="veil">
            {{ t('components.minigame.Taquin.shuffling') }}
          </div>
        </Transition>
        <Transition name="pop">
          <div v-if="won" class="result">
            <b>{{ t('components.minigame.Taquin.solved') }}</b>
            <span>{{ t('components.minigame.Taquin.summary', { moves: puzzle.moves.value, time: formatted }) }}</span>
          </div>
        </Transition>
      </div>
    </div>
    <p class="help" aria-live="polite">
      <template v-if="guide">
        {{ t('components.minigame.Taquin.guide') }}
        <b>{{ t('components.minigame.Taquin.remaining', guide.remaining) }}</b>
      </template>
      <template v-else-if="!won">
        <span class="sm:hidden">{{ t('components.minigame.Taquin.stuck') }}</span>
        <span class="hidden sm:inline">{{ t('components.minigame.Taquin.keys') }}</span>
      </template>
    </p>
  </div>
</template>

<style scoped>
.stat {
  color: rgb(107 114 128);
}
.stat b {
  color: inherit;
  font-size: 1.125rem;
  font-weight: 800;
}
:global(.dark .stat) {
  color: rgb(156 163 175);
}
.tool {
  display: flex;
  height: 2.5rem;
  width: 2.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.5rem;
  background: rgb(0 0 0 / 0.07);
  transition: background-color 0.15s;
  touch-action: manipulation;
}
.tool:hover:not(:disabled) {
  background: rgb(0 0 0 / 0.14);
}
.tool.on {
  /* Doit passer devant le survol (qui reste collé après un toucher) et le thème sombre. */
  background: rgb(var(--brand-solid)) !important;
  color: #fff;
}
.tool:disabled {
  opacity: 0.4;
}
:global(.dark .tool) {
  background: rgb(255 255 255 / 0.1);
}
:global(.dark .tool:hover:not(:disabled)) {
  background: rgb(255 255 255 / 0.18);
}
.tool:focus-visible,
.tile:focus-visible {
  outline: 2px solid rgb(var(--brand-solid));
  outline-offset: 2px;
}

.board {
  overflow: hidden;
  border-radius: 0.75rem;
  background: rgb(0 0 0 / 0.12);
  touch-action: none;
}
.tile {
  position: absolute;
  left: 0;
  top: 0;
  padding: 2px;
  transition: transform 0.18s cubic-bezier(0.3, 0.7, 0.3, 1);
  will-change: transform;
  cursor: pointer;
}
.board.shuffling .tile {
  transition-duration: 0.07s;
  pointer-events: none;
}
.face {
  position: relative;
  display: flex;
  height: 100%;
  width: 100%;
  align-items: center;
  justify-content: center;
  border-radius: 0.5rem;
  background-color: #eef0f3;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.18);
  transition:
    box-shadow 0.2s,
    filter 0.2s;
}
:global(.dark .face) {
  background-color: #3a4150;
}
.tile:active .face {
  filter: brightness(0.9);
}
.tile.placed .face {
  box-shadow: inset 0 0 0 2px rgb(var(--brand-solid) / 0.75);
}
.tile.hinted .face {
  box-shadow: inset 0 0 0 4px rgb(var(--brand-solid));
}
.arrow {
  display: flex;
  height: 2.5rem;
  width: 2.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: rgb(var(--brand-solid));
  color: #fff;
  box-shadow: 0 0 0 2px #fff;
  animation: taquin-nudge 0.9s ease-in-out infinite;
}
.arrow.up {
  --dy: -0.4rem;
}
.arrow.down {
  --dy: 0.4rem;
}
.arrow.left {
  --dx: -0.4rem;
}
.arrow.right {
  --dx: 0.4rem;
}
.help {
  min-height: 1.25rem;
  text-align: center;
  font-size: 0.8125rem;
  line-height: 1.25rem;
  color: rgb(107 114 128);
}
:global(.dark .help) {
  color: rgb(156 163 175);
}
.tile.hole {
  opacity: 0;
  pointer-events: none;
  transition:
    transform 0.18s,
    opacity 0.5s 0.15s;
}
.tile.hole-shown {
  opacity: 1;
}
.num {
  position: absolute;
  left: 0.25rem;
  top: 0.25rem;
  min-width: 1.4rem;
  border-radius: 0.375rem;
  background: rgb(0 0 0 / 0.65);
  padding: 0 0.3rem;
  text-align: center;
  font-size: 0.8rem;
  font-weight: 800;
  line-height: 1.4rem;
  color: #fff;
}
.preview,
.veil,
.result {
  position: absolute;
  inset: 0;
  z-index: 5;
}
.preview {
  background-size: 100% 100%;
  pointer-events: none;
  border-radius: inherit;
}
.veil {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 0.75rem;
  font-weight: 700;
  color: #fff;
  text-shadow: 0 1px 3px rgb(0 0 0 / 0.7);
  pointer-events: none;
}
.result {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 0.125rem;
  padding-bottom: 0.75rem;
  background: linear-gradient(transparent 50%, rgb(0 0 0 / 0.7));
  color: #fff;
  pointer-events: none;
}
.result b {
  font-size: 1.5rem;
  font-weight: 800;
}
.board.won {
  animation: taquin-win 0.6s ease-out;
}
@keyframes taquin-nudge {
  50% {
    transform: translate(var(--dx, 0), var(--dy, 0));
  }
}
@keyframes taquin-win {
  40% {
    transform: scale(1.03);
  }
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.pop-enter-active {
  transition:
    opacity 0.35s,
    transform 0.35s cubic-bezier(0.3, 1.4, 0.5, 1);
}
.pop-enter-from {
  opacity: 0;
  transform: translateY(0.75rem);
}
</style>
