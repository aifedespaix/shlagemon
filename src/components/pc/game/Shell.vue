<script setup lang="ts">
import type { PcGameId, PcGameLevel } from '~/data/pc/games'
import { isTypingTarget } from '~/composables/useDirectionKeys'

/**
 * Shell shared by every PC game: header (back, title, rules), levels, play
 * area measured for the game (no scroll, ever), footer with the game's own
 * actions and a restart button that cannot be hit by mistake, rules shown on
 * the first launch, and the result card.
 */
const props = defineProps<{
  game: PcGameId
  title: string
  level: PcGameLevel
  /** Name of each level (size, difficulty), shown under the title. */
  labels: Record<PcGameLevel, string>
  /** Short rules, one sentence each (3 lines at most). */
  help: string[]
  /** A game is in progress: restarting or changing level asks for confirmation. */
  dirty?: boolean
  outcome?: 'won' | 'lost' | null
  outcomeText?: string
  /** Boxes given by a win (empty: already taken today). */
  boxes?: readonly string[] | null
  /** Label of the restart button (default: "Restart"). */
  restartLabel?: string
  /** Keyboard shortcuts of the game, listed with the rules on computers. */
  shortcuts?: { keys: string, label: string }[]
}>()

const emit = defineEmits<{
  'update:level': [level: PcGameLevel]
  'restart': []
}>()

/*
 * Slots: `default` (the game, receives `{ width, height }`: the play area in
 * pixels), `stats` (line above the board), `controls` (between the board and
 * the footer), `actions` (footer, left of the restart button).
 */

const { t } = useI18n()
const sfx = usePcSfx()
const stats = useStatsStore()
// Temps passé sur le jeu, tant que l'onglet est affiché.
useIntervalFn(() => {
  if (!document.hidden)
    stats.recordGame(`pc:${props.game}`, 5)
}, 5000)
const windowCtl = inject<{ close: () => void } | null>('pcWindow', null)

const seen = useLocalStorage<Record<string, boolean>>('shlagemon-pc-help', {})
/** Rules shown: the game pauses its keyboard while they are open. */
const helpOpen = defineModel<boolean>('helpOpen', { default: false })
onMounted(() => {
  helpOpen.value = !seen.value[props.game]
})
function closeHelp() {
  seen.value = { ...seen.value, [props.game]: true }
  helpOpen.value = false
  sfx.play('pcClick')
}

function goBack() {
  windowCtl?.close()
}
/** Back (gesture, browser button, Escape): closes the rules first, then the game. */
useBackLayer(() => {
  if (helpOpen.value)
    closeHelp()
  else
    goBack()
})

// Quitter l'ordi depuis le bouton « Village » ne perd pas une partie sans prévenir.
useVillageExitGuard(() => props.dirty && !props.outcome
  ? {
      title: t('components.pc.game.Shell.quitTitle'),
      text: t('components.pc.game.Shell.quitText'),
      confirmLabel: t('components.pc.game.Shell.quitConfirm'),
      stayLabel: t('components.pc.game.Shell.quitStay'),
    }
  : null)

const area = ref<HTMLElement | null>(null)
const { width, height } = useElementSize(area)

/** The result card can be hidden to look at the board. */
const dismissed = ref(false)
const over = computed(() => !!props.outcome)

/* Two taps to lose a game in progress: arm, then confirm within 3 s. */
const armed = ref<'restart' | PcGameLevel | null>(null)
let armTimer: ReturnType<typeof setTimeout> | undefined
function arm(what: 'restart' | PcGameLevel) {
  armed.value = what
  clearTimeout(armTimer)
  armTimer = setTimeout(() => {
    armed.value = null
  }, 3000)
}
function disarm() {
  clearTimeout(armTimer)
  armed.value = null
}
onBeforeUnmount(() => clearTimeout(armTimer))

function onRestart() {
  sfx.play('pcClick')
  if (props.dirty && !over.value && armed.value !== 'restart') {
    arm('restart')
    return
  }
  disarm()
  dismissed.value = false
  emit('restart')
}
function onLevel(next: PcGameLevel) {
  // Touching the current level again deals a new game.
  if (props.dirty && !over.value && armed.value !== next) {
    arm(next)
    return
  }
  disarm()
  emit('update:level', next)
}

watch(() => props.outcome, () => {
  dismissed.value = false
  disarm()
})
watch(() => props.dirty, (d) => {
  if (!d)
    disarm()
})

/** A mouse and a keyboard: worth listing the shortcuts and focusing "Play again". */
const hasKeyboard = useMediaQuery('(hover: hover) and (pointer: fine)')
const allShortcuts = computed(() => [
  ...(props.shortcuts ?? []),
  { keys: 'R', label: props.restartLabel || t('components.pc.game.Shell.restart') },
  {
    keys: '?',
    label: t('components.pc.game.Shell.rules'),
  },
])

// On the window: the shortcuts work before anything in the game has focus.
useEventListener('keydown', (event: KeyboardEvent) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || isTypingTarget(event.target))
    return
  const key = event.key.toLowerCase()
  if (key === '?' || key === 'h') {
    event.preventDefault()
    if (helpOpen.value)
      closeHelp()
    else
      helpOpen.value = true
  }
  else if (key === 'r' && !helpOpen.value) {
    event.preventDefault()
    onRestart()
  }
})

// Enter deals the next game once one is over.
const resultEl = ref<HTMLElement | null>(null)
watch(() => props.outcome, async (value) => {
  if (!value || !hasKeyboard.value)
    return
  await nextTick()
  resultEl.value?.querySelector<HTMLElement>('[data-replay]')?.focus({ preventScroll: true })
})
</script>

<template>
  <div class="relative h-full min-h-0 flex flex-col overflow-hidden bg-gray-100 dark:bg-gray-800">
    <header class="h-12 flex shrink-0 items-center gap-1 bg-blue-700 px-1 text-white">
      <button
        type="button"
        class="h-11 min-w-11 flex items-center justify-center gap-1 rounded-lg pl-1 pr-3 text-sm font-semibold active:bg-white/25 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
        :aria-label="t('components.pc.game.Shell.back')"
        @click="goBack"
      >
        <span class="i-carbon:arrow-left h-6 w-6" aria-hidden="true" />
        <span class="hidden min-[400px]:inline">{{ t('components.pc.game.Shell.back') }}</span>
      </button>
      <div class="min-w-0 flex flex-1 flex-col items-center leading-tight">
        <h2 class="m-0 max-w-full truncate text-sm font-bold">
          {{ title }}
        </h2>
        <p class="m-0 max-w-full truncate text-[11px] text-white/80">
          {{ labels[level] }}
        </p>
      </div>
      <button
        type="button"
        class="h-11 min-w-11 flex items-center justify-center rounded-lg active:bg-white/25 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
        :class="helpOpen ? 'bg-white/25' : ''"
        :aria-label="t('components.pc.game.Shell.help')"
        :aria-pressed="helpOpen"
        @click="helpOpen = !helpOpen"
      >
        <span class="i-carbon:help h-6 w-6" aria-hidden="true" />
      </button>
    </header>

    <div class="shrink-0 px-2 pt-2">
      <PcGameLevelPicker :game="game" :model-value="level" :armed="armed === 'restart' ? null : armed" @update:model-value="onLevel" />
    </div>

    <div v-if="$slots.stats" class="shrink-0 px-3 pt-1.5 text-sm">
      <slot name="stats" />
    </div>

    <div ref="area" class="relative min-h-0 flex flex-1 items-center justify-center p-2">
      <slot :width="Math.max(0, width - 16)" :height="Math.max(0, height - 16)" />

      <div
        v-if="outcome && !dismissed"
        ref="resultEl"
        class="absolute inset-x-2 bottom-2 z-10 flex flex-col items-center gap-1.5 border-2 rounded-xl bg-white p-3 text-center shadow-lg dark:bg-gray-900"
        :class="outcome === 'won' ? 'border-emerald-600' : 'border-amber-600'"
        role="status"
      >
        <button
          type="button"
          class="absolute right-0.5 top-0.5 h-10 w-10 flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
          :aria-label="t('components.pc.game.Shell.hideResult')"
          @click="dismissed = true"
        >
          <span class="i-carbon:close h-5 w-5" aria-hidden="true" />
        </button>
        <p class="m-0 flex items-center gap-1.5 px-8 text-sm font-bold" :class="outcome === 'won' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'">
          <span :class="outcome === 'won' ? 'i-carbon:checkmark-filled' : 'i-carbon:warning-filled'" class="h-5 w-5 shrink-0" aria-hidden="true" />
          {{ outcomeText }}
        </p>
        <PcGameReward v-if="outcome === 'won' && boxes" :game="game" :boxes="boxes" />
        <div class="w-full flex gap-2">
          <UiButton class="flex-1" variant="outline" tone="neutral" size="md" native-type="button" @click="goBack">
            {{ t('components.pc.game.Shell.back') }}
          </UiButton>
          <UiButton data-replay class="flex-1" variant="plain" tone="brand" size="md" native-type="button" @click="onRestart">
            {{ outcome === 'won' ? t('components.pc.game.Shell.replay') : t('components.pc.game.Shell.retry') }}
          </UiButton>
        </div>
      </div>
    </div>

    <div v-if="$slots.controls" class="shrink-0 px-2 pb-1">
      <slot name="controls" />
    </div>

    <!-- Rules: first launch, then behind the ? button -->
    <div
      v-if="helpOpen"
      class="absolute inset-x-0 bottom-0 top-12 z-20 flex flex-col gap-2 overflow-y-auto bg-white p-4 dark:bg-gray-900"
      role="dialog"
      :aria-label="t('components.pc.game.Shell.rules')"
    >
      <h3 class="m-0 text-base font-bold">
        {{ t('components.pc.game.Shell.rules') }}
      </h3>
      <ol class="m-0 flex flex-col list-none gap-2 pl-0 text-sm">
        <li v-for="(line, i) in help" :key="i" class="flex items-start gap-2">
          <span class="h-6 w-6 flex shrink-0 items-center justify-center rounded-full bg-blue-700 text-xs text-white font-bold">{{ i + 1 }}</span>
          <span class="pt-0.5">{{ line }}</span>
        </li>
      </ol>
      <template v-if="hasKeyboard">
        <h4 class="m-0 mt-2 text-sm font-bold">
          {{ t('components.pc.game.Shell.shortcuts') }}
        </h4>
        <dl class="grid grid-cols-[max-content_1fr] m-0 items-center gap-x-3 gap-y-1 text-sm">
          <template v-for="s in allShortcuts" :key="s.keys">
            <dt>
              <kbd class="border border-gray-400 rounded bg-gray-100 px-1.5 py-0.5 text-xs font-bold font-sans dark:border-gray-500 dark:bg-gray-800">{{ s.keys }}</kbd>
            </dt>
            <dd class="m-0">
              {{ s.label }}
            </dd>
          </template>
        </dl>
      </template>
      <p class="m-0 text-xs text-gray-600 dark:text-gray-300">
        {{ t('components.pc.game.Shell.rewardRule') }}
      </p>
      <UiButton class="mt-auto" variant="plain" tone="brand" size="lg" block native-type="button" @click="closeHelp">
        {{ t('components.pc.game.Shell.gotIt') }}
      </UiButton>
    </div>

    <footer class="flex shrink-0 items-center gap-2 border-t border-gray-300 bg-gray-200 p-2 dark:border-gray-600 dark:bg-gray-900">
      <div class="min-w-0 flex flex-1 items-center gap-2">
        <slot name="actions" />
      </div>
      <button
        type="button"
        class="h-11 min-w-28 flex items-center justify-center gap-1.5 border-2 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
        :class="armed === 'restart'
          ? 'border-red-700 bg-red-700 text-white'
          : 'border-gray-400 bg-white text-gray-800 hover:bg-gray-100 dark:border-gray-500 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700'"
        @click="onRestart"
        @blur="disarm"
      >
        <span :class="armed === 'restart' ? 'i-carbon:warning-filled' : 'i-carbon:restart'" class="h-5 w-5" aria-hidden="true" />
        {{ armed === 'restart' ? t('components.pc.game.Shell.confirm') : (restartLabel || t('components.pc.game.Shell.restart')) }}
      </button>
    </footer>
  </div>
</template>
