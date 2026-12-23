<script setup lang="ts">
import { CONTEST_ROUNDS } from '~/data/appeaux'
import { drawCries } from '~/utils/appeaux'

/**
 * Concours d'appeau : Zemmerde pousse une suite de cris, le joueur la rejoue.
 * Cinq manches, de deux à six cris ; une erreur et on reprend au début.
 */
const emit = defineEmits<{ (e: 'won'): void, (e: 'quit'): void }>()
const { t } = useI18n()
const audio = useAudioStore()

const CRIES = [
  { key: 'duck', color: '#4d7c0f' },
  { key: 'owl', color: '#0369a1' },
  { key: 'boar', color: '#b45309' },
  { key: 'cow', color: '#b91c1c' },
] as const

const round = ref(0)
const sequence = ref<number[]>([])
const step = ref(0)
const lit = ref<number | null>(null)
const state = ref<'idle' | 'listen' | 'play' | 'failed' | 'won'>('idle')
let timers: ReturnType<typeof setTimeout>[] = []

function later(ms: number, run: () => void) {
  timers.push(setTimeout(run, ms))
}

function clearTimers() {
  timers.forEach(clearTimeout)
  timers = []
}

function sound(cry: number) {
  audio.playSynthSfx(`cry${cry as 0 | 1 | 2 | 3}`)
  lit.value = cry
  later(320, () => {
    lit.value = null
  })
}

function playRound() {
  clearTimers()
  lit.value = null
  state.value = 'listen'
  step.value = 0
  sequence.value = drawCries(CONTEST_ROUNDS[round.value])
  sequence.value.forEach((cry, i) => later(600 + i * 520, () => sound(cry)))
  later(600 + sequence.value.length * 520, () => {
    state.value = 'play'
  })
}

function start() {
  round.value = 0
  playRound()
}

function press(cry: number) {
  if (state.value !== 'play')
    return
  clearTimers()
  sound(cry)
  if (cry !== sequence.value[step.value]) {
    state.value = 'failed'
    return
  }
  step.value += 1
  if (step.value < sequence.value.length)
    return
  round.value += 1
  if (round.value >= CONTEST_ROUNDS.length) {
    state.value = 'won'
    emit('won')
    return
  }
  state.value = 'listen'
  later(500, playRound)
}

onBeforeUnmount(clearTimers)
</script>

<template>
  <div class="max-w-sm w-full flex flex-col gap-3">
    <div class="flex items-center justify-between text-sm font-bold">
      <span>{{ t('components.appeau.Contest.title') }}</span>
      <span class="tabular-nums">{{ t('components.appeau.Contest.round', { n: Math.min(round + 1, CONTEST_ROUNDS.length), total: CONTEST_ROUNDS.length }) }}</span>
    </div>
    <div class="flex gap-1.5" aria-hidden="true">
      <span v-for="(_, i) in CONTEST_ROUNDS" :key="i" class="h-2 flex-1 rounded-full" :class="i < round ? 'bg-emerald-500' : 'bg-gray-500/25'" />
    </div>
    <p class="m-0 min-h-10 text-center text-sm op-75" aria-live="polite">
      {{ t(`components.appeau.Contest.${state}`, { n: step, total: sequence.length }) }}
    </p>
    <div class="grid grid-cols-2 gap-2">
      <button
        v-for="(cry, i) in CRIES"
        :key="cry.key"
        type="button"
        class="h-20 cursor-pointer border-4 rounded-xl text-lg text-white font-800"
        :class="lit === i ? 'border-gray-900 dark:border-white brightness-125' : 'border-transparent'"
        :style="{ background: cry.color }"
        :aria-disabled="state !== 'play'"
        @click="press(i)"
      >
        {{ t(`components.appeau.Contest.cries.${cry.key}`) }}
      </button>
    </div>
    <div class="flex justify-center gap-2">
      <UiButton v-if="state === 'idle' || state === 'failed' || state === 'won'" native-type="button" @click="start">
        {{ t(state === 'idle' ? 'components.appeau.Contest.start' : 'components.appeau.Contest.again') }}
      </UiButton>
      <UiButton variant="ghost" tone="neutral" native-type="button" @click="emit('quit')">
        {{ t('components.appeau.Contest.quit') }}
      </UiButton>
    </div>
  </div>
</template>
