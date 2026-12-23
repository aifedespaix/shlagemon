<script setup lang="ts">
import type { BallId } from '~/data/items/shlageball'
import { balls } from '~/data/items/shlageball'
import { ballMaxLevel, isBallTooWeak } from '~/utils/capture'
import { safeFocus } from '~/utils/focus'
import { formatCompact, formatExact } from '~/utils/formatCompact'

const inventory = useInventoryStore()
const ballStore = useBallStore()
const ballShop = useBallShopStore()
const shortcut = useKingShortcutStore()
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

function goShopping() {
  if (ballShop.goToLatestBallShop())
    ballStore.close()
}

function choose(id: BallId) {
  ballStore.equip(id)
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
</script>

<template>
  <UiModal v-model="ballStore.isVisible" size="sm" :title="t('components.ball.SelectionModal.title')">
    <div ref="panelRef" class="flex flex-col gap-3">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        {{ ballStore.targetLevel !== null
          ? t('components.ball.SelectionModal.infoTarget', { level: ballStore.targetLevel })
          : t('components.ball.SelectionModal.info') }}
      </p>
      <div
        role="radiogroup"
        class="flex flex-col gap-2"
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
          <ItemVisual :item="ball" class="h-11 w-11 shrink-0" />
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
            <span v-tooltip="formatExact(ball.qty, locale)" class="text-lg font-bold tabular-nums">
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
      <div v-if="!hasStock" class="flex flex-col gap-2 text-center">
        <p class="text-sm text-gray-600 dark:text-gray-300">
          {{ t('components.ball.SelectionModal.none') }}
        </p>
        <template v-if="ballShop.latestBallVillage">
          <UiButton block :disabled="shortcut.blocked" data-test="ball-buy" @click="goShopping">
            <span class="i-carbon-shopping-cart" aria-hidden="true" />
            {{ t('components.ball.SelectionModal.buy') }}
          </UiButton>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            {{ shortcut.blocked
              ? t('components.ball.SelectionModal.buyLater')
              : t('components.ball.SelectionModal.buyWhere', { village: t(ballShop.latestBallVillage.name) }) }}
          </p>
        </template>
      </div>
    </div>
  </UiModal>
</template>
