<script setup lang="ts">
import type { BaseShlagemon } from '~/type'
import type { MindFeedback } from '~/utils/mastermind'
import { onKeyStroke, useTimeoutFn } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { allShlagemons } from '~/data/shlagemons'
import { useAudioStore } from '~/stores/audio'
import { firstEmpty, placeInGuess, scoreGuess } from '~/utils/mastermind'
import { sample } from '~/utils/random'

const emit = defineEmits<{ (e: 'win'): void, (e: 'lose'): void }>()

const { t, tm } = useI18n()
const audio = useAudioStore()

const PALETTE_SIZE = 12
const comboLength = 6
const maxAttempts = 5

interface DragSource {
  id: string
  /** Case de la ligne en cours d'où l'on part (glisser pour échanger ou retirer). */
  slot?: number
  /** Colonne d'une ancienne ligne d'où l'on copie. */
  col?: number
}

const palette = ref<BaseShlagemon[]>([])
const solution = ref<string[]>([])
const attempts = ref<string[][]>([])
const feedback = ref<MindFeedback[][]>([])
const guess = ref<(string | null)[]>(emptyGuess())
const selected = ref<number | null>(null)
const status = ref<'playing' | 'won' | 'lost'>('playing')
const message = ref('')
/** Ligne dont le résultat est en train d'être révélé (animation séquentielle). */
const revealing = ref(-1)

const attemptsLeft = computed(() => maxAttempts - attempts.value.length)
const filled = computed(() => guess.value.filter(Boolean).length)
const complete = computed(() => filled.value === comboLength)
const playing = computed(() => status.value === 'playing')
const cursor = computed(() => selected.value ?? firstEmpty(guess.value))
const lastGreens = computed(() => {
  const last = feedback.value.length - 1
  return last < 0
    ? []
    : feedback.value[last].map((f, i) => f === 'green'
        ? i
        : -1).filter(i => i >= 0)
})
/** Un Shlagémon noté « gris » n'est pas dans la solution : on le grise dans la palette. */
const absentIds = computed(() => {
  const set = new Set<string>()
  attempts.value.forEach((row, i) => row.forEach((id, j) => {
    if (feedback.value[i]?.[j] === 'gray')
      set.add(id)
  }))
  return set
})

function emptyGuess(): (string | null)[] {
  return Array.from({ length: comboLength }).fill(null)
}

function nameOf(id: string | null) {
  return palette.value.find(p => p.id === id)?.name ?? ''
}

function initGame() {
  palette.value = sample(allShlagemons, PALETTE_SIZE)
  solution.value = sample(palette.value.map(p => p.id), comboLength)
  attempts.value = []
  feedback.value = []
  guess.value = emptyGuess()
  selected.value = null
  status.value = 'playing'
  message.value = ''
  revealing.value = -1
}

function put(to: number, src: DragSource) {
  if (!playing.value || to < 0 || to >= comboLength)
    return
  guess.value = placeInGuess(guess.value, to, src.id, src.slot)
  selected.value = null
}

function clearSlot(i: number) {
  guess.value[i] = null
  if (selected.value === i)
    selected.value = null
}

function clearAll() {
  guess.value = emptyGuess()
  selected.value = null
}

/** Reprend les Shlagémon bien placés de la dernière tentative. */
function keepGreens() {
  if (!playing.value || !lastGreens.value.length)
    return
  const last = attempts.value[attempts.value.length - 1]
  const next = guess.value.slice()
  for (const i of lastGreens.value) {
    const existing = next.indexOf(last[i])
    if (existing !== -1 && existing !== i)
      next[existing] = null
    next[i] = last[i]
  }
  guess.value = next
  selected.value = null
}

/* ------------------------------------------------------------------ */
/* Appui / glisser : un seul geste pour la souris et le doigt.         */
/* Un appui court = « tap », un déplacement de plus de 6 px = glisser. */
/* ------------------------------------------------------------------ */

const drag = reactive({
  active: false,
  id: '',
  x: 0,
  y: 0,
  over: -1,
})
let pending: { src: DragSource, x: number, y: number } | null = null

function slotAt(e: PointerEvent): number {
  if (typeof document === 'undefined')
    return -1
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-slot]')
  return el
    ? Number(el.dataset.slot)
    : -1
}

function tap(src: DragSource) {
  if (!playing.value)
    return
  if (src.slot !== undefined) {
    // case de la ligne en cours : sélectionner, ou retirer si déjà sélectionnée
    if (guess.value[src.slot] && selected.value === src.slot) {
      clearSlot(src.slot)
    }
    else {
      selected.value = selected.value === src.slot
        ? null
        : src.slot
    }
    return
  }
  // palette ou ancienne ligne : poser dans la case choisie, sinon la première libre
  // (une ancienne ligne copie dans sa propre colonne quand aucune case n'est choisie)
  const target = selected.value ?? (src.col !== undefined
    ? src.col
    : firstEmpty(guess.value))
  put(target < 0
    ? comboLength - 1
    : target, src)
}

function onDown(e: PointerEvent, src: DragSource) {
  if (!playing.value || (e.pointerType === 'mouse' && e.button !== 0))
    return
  pending = { src, x: e.clientX, y: e.clientY }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
}

function onMove(e: PointerEvent) {
  if (!pending)
    return
  if (!drag.active) {
    if (Math.hypot(e.clientX - pending.x, e.clientY - pending.y) < 6)
      return
    drag.active = true
    drag.id = pending.src.id
  }
  drag.x = e.clientX
  drag.y = e.clientY
  drag.over = slotAt(e)
}

function stopListening() {
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
  window.removeEventListener('pointercancel', onCancel)
}

function onCancel() {
  stopListening()
  pending = null
  drag.active = false
  drag.over = -1
}

function onUp(e: PointerEvent) {
  stopListening()
  const p = pending
  pending = null
  if (!p)
    return
  if (drag.active) {
    const target = slotAt(e)
    drag.active = false
    drag.over = -1
    if (target >= 0)
      put(target, p.src)
    else if (p.src.slot !== undefined && playing.value)
      clearSlot(p.src.slot) // sorti de la ligne : on retire
    return
  }
  tap(p.src)
}

/** Activation au clavier (Entrée / Espace donnent un clic sans coordonnées). */
function onKeyActivate(e: MouseEvent, src: DragSource) {
  if (e.detail === 0)
    tap(src)
}

onBeforeUnmount(stopListening)

/* ------------------------------------------------------------------ */

function validate() {
  if (!playing.value || !complete.value)
    return
  const current = guess.value.slice() as string[]
  const res = scoreGuess(current, solution.value)
  attempts.value.push(current)
  feedback.value.push(res)
  const row = attempts.value.length - 1
  revealing.value = row
  res.forEach((r, idx) => {
    useTimeoutFn(() => {
      audio.playSfx(r === 'green'
        ? 'mini-game-shlagmind-good'
        : r === 'yellow'
          ? 'mini-game-shlagmind-neutral'
          : 'mini-game-shlagmind-bad')
    }, idx * 180)
  })
  useTimeoutFn(() => {
    if (revealing.value === row)
      revealing.value = -1
  }, comboLength * 180 + 400)

  selected.value = null
  if (res.every(r => r === 'green')) {
    status.value = 'won'
    message.value = t('components.minigame.MasterMind.win')
    useTimeoutFn(() => emit('win'), 1500)
  }
  else if (attempts.value.length >= maxAttempts) {
    status.value = 'lost'
    message.value = t('components.minigame.MasterMind.lose')
    useTimeoutFn(() => emit('lose'), 2600)
  }
  else {
    const list = tm('components.minigame.MasterMind.messages')
    const count = Array.isArray(list)
      ? list.length
      : 0
    if (count)
      message.value = t(`components.minigame.MasterMind.messages[${Math.floor(Math.random() * count)}]`)
    guess.value = emptyGuess()
  }
}

onKeyStroke('Enter', (e) => {
  if (e.target instanceof HTMLButtonElement)
    return
  validate()
})
onKeyStroke('Backspace', () => {
  if (!playing.value)
    return
  if (selected.value !== null)
    return clearSlot(selected.value)
  for (let i = comboLength - 1; i >= 0; i--) {
    if (guess.value[i])
      return clearSlot(i)
  }
})

function counts(i: number) {
  const row = feedback.value[i] ?? []
  return {
    green: row.filter(f => f === 'green').length,
    yellow: row.filter(f => f === 'yellow').length,
  }
}

const FB_STYLE: Record<MindFeedback, string> = {
  green: 'bg-green-500/85 dark:bg-green-600/80',
  yellow: 'bg-amber-400/85 dark:bg-amber-500/75',
  gray: 'bg-slate-400/60 dark:bg-slate-600/70',
}
const FB_ICON: Record<MindFeedback, string> = {
  green: 'i-carbon-checkmark',
  yellow: 'i-carbon-arrows-horizontal',
  gray: 'i-carbon-close',
}

initGame()
defineExpose({
  solution,
  guess,
  attempts,
  status,
  validate,
  put,
})
</script>

<template>
  <div class="mm relative h-full min-h-0 w-full flex flex-1 flex-col items-center gap-1.5 p-1 sm:gap-2">
    <!-- Entête : tentatives, message, légende -->
    <div class="max-w-[36rem] min-h-6 w-full flex shrink-0 items-center gap-2 text-xs">
      <div
        v-tooltip="t('components.minigame.MasterMind.attemptsLeft', { n: attemptsLeft })"
        class="flex shrink-0 items-center gap-1"
        role="img"
        :aria-label="t('components.minigame.MasterMind.attemptsLeft', { n: attemptsLeft })"
      >
        <span
          v-for="n in maxAttempts"
          :key="n"
          class="h-2.5 w-5 rounded-full transition-colors duration-300"
          :class="n <= attempts.length ? 'bg-slate-300 dark:bg-slate-600' : 'bg-brand-500'"
        />
      </div>
      <p class="mm-msg m-0 min-w-0 flex-1 truncate text-center font-semibold" role="status">
        <template v-if="status === 'lost'">
          <span class="mr-1 opacity-70">{{ t('components.minigame.MasterMind.solution') }}</span>
        </template>
        <template v-else>
          {{ message || t('components.minigame.MasterMind.hint') }}
        </template>
      </p>
      <div class="flex shrink-0 items-center gap-1.5">
        <span v-tooltip="t('components.minigame.MasterMind.legend.correct')" class="flex items-center gap-0.5">
          <span class="h-4 w-4 flex-center rounded bg-green-500 text-white"><span class="i-carbon-checkmark text-xs" /></span>
          <span class="hidden sm:inline">{{ t('components.minigame.MasterMind.legendShort.correct') }}</span>
        </span>
        <span v-tooltip="t('components.minigame.MasterMind.legend.misplaced')" class="flex items-center gap-0.5">
          <span class="h-4 w-4 flex-center rounded bg-amber-400 text-black"><span class="i-carbon-arrows-horizontal text-xs" /></span>
          <span class="hidden sm:inline">{{ t('components.minigame.MasterMind.legendShort.misplaced') }}</span>
        </span>
        <span v-tooltip="t('components.minigame.MasterMind.legend.absent')" class="flex items-center gap-0.5">
          <span class="h-4 w-4 flex-center rounded bg-slate-400 text-white dark:bg-slate-600"><span class="i-carbon-close text-xs" /></span>
          <span class="hidden sm:inline">{{ t('components.minigame.MasterMind.legendShort.absent') }}</span>
        </span>
      </div>
    </div>

    <!-- Plateau : toujours 5 lignes, la hauteur s'adapte à l'écran -->
    <div
      class="mm-board max-h-[26rem] max-w-[36rem] min-h-0 w-full flex-1 gap-1 sm:gap-1.5"
      role="group"
      :aria-label="t('components.minigame.MasterMind.board')"
    >
      <div
        v-for="row in maxAttempts"
        :key="row"
        class="mm-row min-h-0 rounded-xl p-0.5 transition-colors duration-300 sm:p-1"
        :class="[
          row - 1 === attempts.length && playing ? 'bg-brand-500/15 ring-2 ring-brand-500/70' : 'bg-slate-500/8 dark:bg-white/5',
          row - 1 > attempts.length ? 'opacity-50' : '',
        ]"
      >
        <!-- Ligne jouée -->
        <template v-if="row - 1 < attempts.length">
          <button
            v-for="(id, j) in attempts[row - 1]"
            :key="j"
            type="button"
            class="mm-cell group relative min-h-0 min-w-0 touch-none overflow-hidden rounded-lg bg-white/70 outline-none transition-transform hover:scale-105 dark:bg-slate-800/80 focus-visible:ring-2 focus-visible:ring-brand-500"
            :aria-label="`${nameOf(id)} — ${t(`components.minigame.MasterMind.legend.${feedback[row - 1][j] === 'green' ? 'correct' : feedback[row - 1][j] === 'yellow' ? 'misplaced' : 'absent'}`)}`"
            :disabled="!playing"
            @pointerdown="onDown($event, { id, col: j })"
            @click="onKeyActivate($event, { id, col: j })"
          >
            <span
              class="mm-fill absolute inset-0"
              :class="[FB_STYLE[feedback[row - 1][j]], revealing === row - 1 ? 'mm-fill--in' : '']"
              :style="{ animationDelay: `${j * 180}ms` }"
            />
            <span class="absolute inset-0 p-0.5 sm:p-1">
              <ShlagemonImage :id="id" :alt="nameOf(id)" class="pointer-events-none h-full w-full object-contain" draggable="false" />
            </span>
            <span
              class="absolute right-0.5 top-0.5 h-3.5 w-3.5 flex-center rounded-full bg-black/55 text-white sm:h-4 sm:w-4"
              :class="revealing === row - 1 ? 'mm-badge--in' : ''"
              :style="{ animationDelay: `${j * 180}ms` }"
            >
              <span :class="FB_ICON[feedback[row - 1][j]]" class="text-[10px]" />
            </span>
          </button>
          <div class="mm-score flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold leading-none tabular-nums">
            <span class="flex items-center gap-0.5 text-green-600 dark:text-green-400">{{ counts(row - 1).green }}<span class="i-carbon-checkmark text-xs" /></span>
            <span class="flex items-center gap-0.5 text-amber-600 dark:text-amber-400">{{ counts(row - 1).yellow }}<span class="i-carbon-arrows-horizontal text-xs" /></span>
          </div>
        </template>

        <!-- Ligne en cours -->
        <template v-else-if="row - 1 === attempts.length && playing">
          <button
            v-for="(id, i) in guess"
            :key="i"
            type="button"
            :data-slot="i"
            class="mm-cell relative min-h-0 min-w-0 touch-none overflow-hidden border-2 rounded-lg border-dashed bg-white/70 outline-none transition-all duration-150 dark:bg-slate-800/80 focus-visible:ring-2 focus-visible:ring-brand-500"
            :class="[
              drag.active && drag.over === i ? 'scale-105 border-brand-500 bg-brand-500/25' : '',
              !(drag.active && drag.over === i) && cursor === i ? 'border-brand-500' : '',
              !(drag.active && drag.over === i) && cursor !== i ? (id ? 'border-transparent' : 'border-slate-400/50') : '',
              selected === i ? 'ring-2 ring-brand-500' : '',
            ]"
            :aria-label="id ? nameOf(id) : t('components.minigame.MasterMind.selectSlot')"
            :aria-pressed="selected === i"
            @pointerdown="id ? onDown($event, { id, slot: i }) : onDown($event, { id: '', slot: i })"
            @click="onKeyActivate($event, { id: id ?? '', slot: i })"
          >
            <Transition name="mm-pop" mode="out-in">
              <span v-if="id" :key="id" class="absolute inset-0 p-0.5 sm:p-1">
                <ShlagemonImage :id="id" :alt="nameOf(id)" class="pointer-events-none h-full w-full object-contain" draggable="false" />
              </span>
              <span v-else-if="cursor === i" key="cursor" class="absolute inset-0 flex-center">
                <span class="i-carbon-add text-lg text-brand-500 opacity-70" />
              </span>
            </Transition>
          </button>
          <div class="mm-score flex items-center justify-center text-[11px] font-bold tabular-nums opacity-70">
            {{ filled }}/{{ comboLength }}
          </div>
        </template>

        <!-- Lignes à venir ou ligne finale : cases vides -->
        <template v-else>
          <div v-for="k in comboLength" :key="k" class="mm-cell rounded-lg bg-slate-500/10 dark:bg-white/5" />
          <div />
        </template>
      </div>
    </div>

    <!-- Solution révélée en cas de défaite -->
    <Transition name="mm-pop">
      <div
        v-if="status === 'lost'"
        class="absolute left-1/2 top-8 z-10 flex gap-1 rounded-xl bg-slate-900/90 p-1.5 shadow-lg -translate-x-1/2"
        role="group"
        :aria-label="t('components.minigame.MasterMind.solution')"
      >
        <div v-for="id in solution" :key="id" class="h-10 w-10 sm:h-12 sm:w-12">
          <ShlagemonImage :id="id" :alt="nameOf(id)" class="h-full w-full object-contain" />
        </div>
      </div>
    </Transition>

    <!-- Palette : toujours visible, glisser ou toucher -->
    <div
      class="mm-palette max-w-[36rem] w-full shrink-0 gap-1"
      role="group"
      :aria-label="t('components.minigame.MasterMind.palette')"
    >
      <button
        v-for="m in palette"
        :key="m.id"
        type="button"
        class="relative aspect-square min-h-0 touch-none rounded-lg bg-white/70 outline-none transition active:scale-95 dark:bg-slate-800/80 hover:bg-brand-500/15 focus-visible:ring-2 focus-visible:ring-brand-500"
        :class="guess.includes(m.id) ? 'opacity-45' : ''"
        :aria-label="absentIds.has(m.id) ? `${m.name} — ${t('components.minigame.MasterMind.legend.absent')}` : m.name"
        :disabled="!playing"
        @pointerdown="onDown($event, { id: m.id })"
        @click="onKeyActivate($event, { id: m.id })"
      >
        <span class="absolute inset-0 p-0.5">
          <ShlagemonImage :id="m.id" :alt="m.name" class="pointer-events-none h-full w-full object-contain" :class="absentIds.has(m.id) ? 'grayscale opacity-40' : ''" draggable="false" />
        </span>
        <span v-if="absentIds.has(m.id)" class="absolute inset-0 flex-center text-slate-500"><span class="i-carbon-close text-2xl" /></span>
      </button>
    </div>

    <!-- Actions -->
    <div class="max-w-[36rem] w-full flex shrink-0 items-center gap-1.5">
      <UiButton
        v-tooltip="t('components.minigame.MasterMind.clear')"
        variant="outline"
        tone="neutral"
        size="sm"
        native-type="button"
        class="shrink-0"
        :disabled="!playing || !filled"
        :aria-label="t('components.minigame.MasterMind.clear')"
        @click="clearAll"
      >
        <span class="i-carbon-erase" aria-hidden="true" />
        <span class="hidden sm:inline">{{ t('components.minigame.MasterMind.clear') }}</span>
      </UiButton>
      <UiButton
        v-tooltip="t('components.minigame.MasterMind.keepGreensTip')"
        variant="outline"
        tone="neutral"
        size="sm"
        native-type="button"
        class="shrink-0"
        :disabled="!playing || !lastGreens.length"
        :aria-label="t('components.minigame.MasterMind.keepGreens')"
        @click="keepGreens"
      >
        <span class="i-carbon-checkmark-outline" aria-hidden="true" />
        <span>{{ t('components.minigame.MasterMind.keepGreens') }}</span>
      </UiButton>
      <UiButton
        variant="plain"
        tone="brand"
        size="md"
        native-type="button"
        class="min-w-0 flex-1"
        :disabled="!playing || !complete"
        :aria-label="t('components.minigame.MasterMind.validate')"
        @click="validate"
      >
        <span class="i-carbon-checkmark" aria-hidden="true" />
        {{ t('components.minigame.MasterMind.validate') }}
      </UiButton>
    </div>

    <!-- Fantôme pendant le glisser -->
    <Teleport to="body">
      <div
        v-if="drag.active && drag.id"
        class="pointer-events-none fixed z-[9999] h-14 w-14 rounded-xl bg-white/90 p-1 shadow-lg ring-2 ring-brand-500 dark:bg-slate-800/90"
        :style="{ left: `${drag.x}px`, top: `${drag.y}px`, transform: 'translate(-50%, -60%) rotate(-4deg)' }"
      >
        <ShlagemonImage :id="drag.id" alt="" class="h-full w-full object-contain" />
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.mm-board {
  display: grid;
  grid-template-rows: repeat(5, minmax(0, 1fr));
}
.mm-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr)) 2.4rem;
  gap: 0.25rem;
  align-items: stretch;
}
.mm-palette {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  max-width: min(36rem, 100%);
}
@media (min-width: 640px) {
  .mm-palette {
    grid-template-columns: repeat(12, minmax(0, 1fr));
  }
  .mm-row {
    grid-template-columns: repeat(6, minmax(0, 1fr)) 3rem;
  }
}
/* Sur les écrans bas, on réduit la palette pour laisser la place au plateau. */
@media (max-height: 640px) {
  .mm-palette {
    max-width: 18rem;
  }
}
.mm-fill--in {
  animation: mm-fill 0.35s ease-out both;
  transform-origin: bottom;
}
.mm-badge--in {
  animation: mm-badge 0.35s ease-out both;
}
@keyframes mm-fill {
  from {
    transform: scaleY(0);
  }
  to {
    transform: scaleY(1);
  }
}
@keyframes mm-badge {
  0% {
    transform: scale(0);
  }
  70% {
    transform: scale(1.3);
  }
  100% {
    transform: scale(1);
  }
}
.mm-pop-enter-active {
  transition:
    transform 0.18s ease-out,
    opacity 0.18s ease-out;
}
.mm-pop-leave-active {
  transition: opacity 0.08s;
}
.mm-pop-enter-from {
  transform: scale(0.6);
  opacity: 0;
}
.mm-pop-leave-to {
  opacity: 0;
}
</style>
