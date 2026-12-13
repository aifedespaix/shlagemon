<script setup lang="ts">
import { useElementSize, useTimeoutFn } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { allShlagemons } from '~/data/shlagemons'
import { useAudioStore } from '~/stores/audio'
import { bestPairsGrid } from '~/utils/pairsGrid'
import { shuffle } from '~/utils/random'

const emit = defineEmits(['win'])
const audio = useAudioStore()
const { t } = useI18n()

interface Cell {
  id: number
  monId: string
  name: string
  state: 'hidden' | 'revealed' | 'matched'
  /** Vrai pendant que la paire retournée ne correspond pas. */
  wrong: boolean
}

const PAIRS = 18
const GAP = 4

const wrapper = ref<HTMLElement | null>(null)
const { width, height } = useElementSize(wrapper)
const grid = computed(() => bestPairsGrid(width.value, height.value, PAIRS * 2))
const cardSize = computed(() => Math.max(0, grid.value.cell - GAP))

const board = ref<Cell[]>([])
const attempts = ref(0)
const selected = ref<Cell[]>([])
const done = ref(false)

const matchedPairs = computed(() => board.value.filter(c => c.state === 'matched').length / 2)
const progress = computed(() => `${(matchedPairs.value / PAIRS) * 100}%`)

const { start: startHide, stop: stopHide } = useTimeoutFn(hideSelected, 800, { immediate: false })
const { start: startMatch } = useTimeoutFn(matchSelected, 350, { immediate: false })
const { start: startWin } = useTimeoutFn(() => emit('win'), 1400, { immediate: false })

function reset() {
  stopHide()
  const mons = shuffle(allShlagemons).slice(0, PAIRS)
  board.value = shuffle(mons.flatMap(m => [m, m])).map((m, i) => ({
    id: i,
    monId: m.id,
    name: m.name,
    state: 'hidden',
    wrong: false,
  }))
  attempts.value = 0
  selected.value = []
  done.value = false
}

function hideSelected() {
  selected.value.forEach((c) => {
    c.state = 'hidden'
    c.wrong = false
  })
  selected.value = []
}

function matchSelected() {
  selected.value.forEach((c) => {
    c.state = 'matched'
  })
  selected.value = []
  if (board.value.every(c => c.state === 'matched')) {
    done.value = true
    startWin()
  }
}

function choose(cell: Cell) {
  if (done.value || cell.state !== 'hidden')
    return
  // Une paire ratée est encore visible : on la referme tout de suite plutôt que de faire attendre.
  if (selected.value.length >= 2) {
    if (selected.value[0].monId === selected.value[1].monId)
      return
    stopHide()
    hideSelected()
  }
  cell.state = 'revealed'
  audio.playSfx('mini-game-shlagpairs-turn')
  selected.value.push(cell)
  if (selected.value.length === 2) {
    if (selected.value[0].monId === selected.value[1].monId) {
      startMatch()
    }
    else {
      attempts.value += 1
      selected.value.forEach((c) => {
        c.wrong = true
      })
      startHide()
    }
  }
}

function label(cell: Cell) {
  return cell.state === 'hidden'
    ? t('components.minigame.Pairs.hiddenCard', { n: cell.id + 1 })
    : cell.name
}

onMounted(reset)
defineExpose({ board, choose, attempts, reset })
</script>

<template>
  <div class="pairs h-full min-h-0 w-full flex flex-1 flex-col items-center gap-1.5 p-1 sm:gap-2">
    <div class="max-w-[36rem] w-full flex shrink-0 items-center gap-3 text-sm">
      <span class="flex items-center gap-1 font-bold tabular-nums">
        <span class="i-carbon-checkmark-outline text-green-500" aria-hidden="true" />
        {{ t('components.minigame.Pairs.found', { n: matchedPairs, total: PAIRS }) }}
      </span>
      <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-500/20" aria-hidden="true">
        <div class="h-full rounded-full bg-brand-500 transition-all duration-300" :style="{ width: progress }" />
      </div>
      <span class="flex items-center gap-1 text-xs font-semibold tabular-nums opacity-80" role="status">
        <span class="i-carbon-renew" aria-hidden="true" />
        {{ t('components.minigame.Pairs.attempts', attempts) }}
      </span>
      <UiButton
        v-tooltip="t('components.minigame.Pairs.shuffle')"
        variant="ghost"
        tone="neutral"
        size="xs"
        native-type="button"
        :aria-label="t('components.minigame.Pairs.shuffle')"
        @click="reset"
      >
        <span class="i-carbon-shuffle" aria-hidden="true" />
      </UiButton>
    </div>

    <div ref="wrapper" class="min-h-0 w-full flex flex-1 items-center justify-center">
      <div
        class="grid"
        :style="{
          gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)`,
          gridTemplateRows: `repeat(${grid.rows}, ${grid.cell}px)`,
        }"
        role="group"
        :aria-label="t('components.minigame.Pairs.board')"
      >
        <div
          v-for="(cell, i) in board"
          :key="cell.id"
          class="flex-center"
        >
          <button
            type="button"
            class="card relative select-none outline-none"
            :class="{ 'card--flip': cell.state !== 'hidden', 'card--wrong': cell.wrong, 'card--matched': cell.state === 'matched', 'card--done': done }"
            :style="{ 'width': `${cardSize}px`, 'height': `${cardSize}px`, '--i': i }"
            :aria-label="label(cell)"
            :aria-pressed="cell.state !== 'hidden'"
            :disabled="cell.state === 'matched'"
            @click="choose(cell)"
          >
            <span class="card__inner absolute inset-0">
              <span class="card__face card__back absolute inset-0 flex-center rounded-lg bg-brand-500/85 dark:bg-brand-600/70">
                <span class="i-carbon-help text-xl text-white/70" aria-hidden="true" />
              </span>
              <span class="card__face card__front absolute inset-0 rounded-lg bg-white p-[8%] dark:bg-slate-800">
                <ShlagemonImage :id="cell.monId" :alt="cell.name" class="pointer-events-none h-full w-full object-contain" draggable="false" />
              </span>
            </span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.card {
  perspective: 600px;
  transition: transform 0.12s ease-out;
}
.card:not(:disabled):hover {
  transform: translateY(-2px);
}
.card:not(:disabled):active {
  transform: scale(0.95);
}
.card:focus-visible {
  box-shadow: 0 0 0 3px rgb(var(--brand-500));
  border-radius: 0.5rem;
}
.card__inner {
  transform-style: preserve-3d;
  transition: transform 0.32s cubic-bezier(0.4, 0, 0.2, 1);
}
.card--flip .card__inner {
  transform: rotateY(180deg);
}
.card__face {
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}
.card__front {
  transform: rotateY(180deg);
  transition:
    box-shadow 0.2s,
    background-color 0.2s;
}
.card--wrong .card__front {
  box-shadow: inset 0 0 0 3px rgb(239 68 68);
  animation: pairs-shake 0.35s ease-in-out 0.3s;
}
.card--matched .card__front {
  box-shadow: inset 0 0 0 3px rgb(34 197 94);
  animation: pairs-match 0.4s ease-out;
}
.card--matched {
  opacity: 0.85;
}
.card--done .card__inner {
  animation: pairs-wave 0.6s ease-in-out calc(var(--i) * 25ms) 2;
}
@keyframes pairs-shake {
  0%,
  100% {
    transform: rotateY(180deg) translateX(0);
  }
  25% {
    transform: rotateY(180deg) translateX(-4px);
  }
  75% {
    transform: rotateY(180deg) translateX(4px);
  }
}
@keyframes pairs-match {
  0% {
    transform: rotateY(180deg) scale(1);
  }
  50% {
    transform: rotateY(180deg) scale(1.12);
  }
  100% {
    transform: rotateY(180deg) scale(1);
  }
}
@keyframes pairs-wave {
  0%,
  100% {
    transform: rotateY(180deg) translateY(0);
  }
  50% {
    transform: rotateY(180deg) translateY(-6px);
  }
}
</style>
