<script setup lang="ts">
import type { BallId } from '~/data/items/shlageball'
import { balls } from '~/data/items/shlageball'
import { ballHues } from '~/utils/ball'
import { ballMaxLevel, isBallTooWeak } from '~/utils/capture'
import { safeFocus } from '~/utils/focus'
import { formatCompact, formatExact } from '~/utils/formatCompact'

const inventory = useInventoryStore()
const ballStore = useBallStore()
const { t, locale } = useI18n()

const panelRef = ref<HTMLElement | null>(null)

const options = computed(() =>
  balls.map(b => ({
    ...b,
    qty: inventory.items[b.id] || 0,
    selected: ballStore.current === b.id,
    tooWeak: ballStore.targetLevel !== null && isBallTooWeak(b, ballStore.targetLevel),
  })),
)
const hasStock = computed(() => options.value.some(o => o.qty > 0))

function choose(id: BallId) {
  ballStore.equip(id)
}

function close() {
  ballStore.close()
}

/** Portée de la balle : jusqu'où elle capture (ou capture garantie pour la Master). */
function reachLabel(ball: { id: BallId, catchBonus: number }) {
  if (ball.catchBonus >= 100)
    return t('components.ball.SelectionModal.guaranteed')
  const max = ballMaxLevel(ball)
  return max === null
    ? t('components.ball.SelectionModal.anyLevel')
    : t('components.ball.SelectionModal.upTo', { level: max })
}

watch(() => ballStore.isVisible, async (visible) => {
  if (!visible)
    return
  await nextTick()
  // Ouvert depuis un combat avec une balle trop faible : on vise la première balle qui convient.
  const target = panelRef.value?.querySelector<HTMLElement>('[data-fits="true"]:not(:disabled)')
    ?? panelRef.value?.querySelector<HTMLElement>('[aria-checked="true"]:not(:disabled)')
    ?? panelRef.value?.querySelector<HTMLElement>('button:not(:disabled)')
  safeFocus(target)
})

useEventListener('keydown', (e: KeyboardEvent) => {
  if (ballStore.isVisible && e.key === 'Escape')
    close()
})
</script>

<template>
  <Teleport to="body">
    <Transition name="ball-sheet">
      <div
        v-if="ballStore.isVisible"
        class="fixed inset-0 z-1000 flex items-end justify-center bg-black/50 md:items-center"
        @click.self="close"
      >
        <div
          ref="panelRef"
          class="max-h-[90dvh] w-full flex flex-col gap-3 rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl md:max-w-sm md:rounded-2xl dark:bg-gray-900"
          role="dialog"
          aria-modal="true"
          :aria-label="t('components.ball.SelectionModal.title')"
        >
          <div class="mx-auto h-1.5 w-12 rounded-full bg-gray-300 md:hidden dark:bg-gray-700" aria-hidden="true" />
          <header class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <h3 class="text-lg font-bold">
                {{ t('components.ball.SelectionModal.title') }}
              </h3>
              <p class="text-xs text-gray-500 dark:text-gray-400">
                {{ ballStore.targetLevel !== null
                  ? t('components.ball.SelectionModal.infoTarget', { level: ballStore.targetLevel })
                  : t('components.ball.SelectionModal.info') }}
              </p>
            </div>
            <button
              type="button"
              class="h-11 w-11 flex shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700"
              :aria-label="t('components.ball.SelectionModal.close')"
              @click="close"
            >
              <div i-carbon-close class="h-5 w-5" />
            </button>
          </header>

          <div
            role="radiogroup"
            class="tiny-scrollbar min-h-0 flex flex-col gap-2 overflow-y-auto"
            :aria-label="t('components.ball.SelectionModal.list')"
          >
            <button
              v-for="ball in options"
              :key="ball.id"
              type="button"
              role="radio"
              :aria-checked="ball.selected"
              :disabled="ball.qty <= 0"
              :data-fits="ballStore.targetLevel !== null && !ball.tooWeak && !ball.selected"
              class="min-h-16 w-full flex items-center gap-3 border-2 rounded-xl px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-sky-500 focus-visible:outline-offset-2"
              :class="ball.selected
                ? 'border-sky-600 bg-sky-50 dark:border-sky-400 dark:bg-sky-950'
                : 'border-transparent bg-gray-100 dark:bg-gray-800'"
              :style="ball.qty <= 0 ? { opacity: 0.45 } : undefined"
              @click="choose(ball.id)"
            >
              <img
                loading="lazy"
                decoding="async"
                :src="ball.image"
                alt=""
                class="h-11 w-11 shrink-0"
                :style="{ filter: `hue-rotate(${ballHues[ball.id]})` }"
              >
              <span class="min-w-0 flex flex-1 flex-col">
                <span class="truncate font-semibold">{{ t(ball.name) }}</span>
                <span class="truncate text-xs text-gray-600 dark:text-gray-300">
                  {{ ball.qty > 0 ? reachLabel(ball) : t('components.ball.SelectionModal.out') }}
                </span>
                <span
                  v-if="ball.tooWeak"
                  class="min-w-0 flex items-center gap-1 text-xs text-red-700 font-semibold dark:text-red-300"
                >
                  <div i-carbon-warning-alt class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span class="truncate">{{ t('components.ball.SelectionModal.tooWeak', { level: ballStore.targetLevel }) }}</span>
                </span>
              </span>
              <span class="flex shrink-0 flex-col items-end">
                <span class="text-lg font-bold tabular-nums" :title="formatExact(ball.qty, locale)">
                  ×{{ formatCompact(ball.qty, locale) }}
                </span>
                <span
                  v-if="ball.selected"
                  class="flex items-center gap-1 text-xs text-sky-700 font-semibold dark:text-sky-300"
                >
                  <div i-carbon-checkmark class="h-3.5 w-3.5" />
                  {{ t('components.ball.SelectionModal.equipped') }}
                </span>
              </span>
            </button>
          </div>
          <p v-if="!hasStock" class="text-center text-sm text-gray-600 dark:text-gray-300">
            {{ t('components.ball.SelectionModal.none') }}
          </p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.ball-sheet-enter-active,
.ball-sheet-leave-active {
  transition: background-color 0.2s;
}
.ball-sheet-enter-active > div,
.ball-sheet-leave-active > div {
  transition: transform 0.22s cubic-bezier(0.33, 1.02, 0.57, 1.01);
}
.ball-sheet-enter-from,
.ball-sheet-leave-to {
  background-color: transparent;
}
.ball-sheet-enter-from > div,
.ball-sheet-leave-to > div {
  transform: translateY(100%);
}
@media (prefers-reduced-motion: reduce) {
  .ball-sheet-enter-active > div,
  .ball-sheet-leave-active > div {
    transition: none;
  }
}
</style>
