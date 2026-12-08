<script setup lang="ts">
import type { EtronPost } from '~/stores/pcGames'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { roundPrice } from '~/utils/barRound'
import { ETRC_FEE } from '~/utils/etronCoin'

/**
 * Étron Coin wallet: the live price of Étron Muscle's crypto, the tokens the
 * player holds, buy and sell buttons, and Étron Muscle's posts that move the
 * market. The market keeps moving while the player is away.
 */
const { t } = useI18n()
const games = usePcGamesStore()
const game = useGameStore()
const wildLevel = useWildLevelStore()
const chatTime = useChatTime()

games.syncEtron()
useIntervalFn(() => games.syncEtron(), 2000)

const history = computed(() => games.etronHistory)
const first = computed(() => history.value[0]?.price ?? games.etronPrice)
const change = computed(() => (games.etronPrice - first.value) / first.value)
const rising = computed(() => change.value >= 0)

/** Chart path in a 100 × 40 box. */
const chart = computed(() => {
  const points = history.value
  if (points.length < 2)
    return { line: '', area: '' }
  const prices = points.map(p => p.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const span = max - min || 1
  const coords = prices.map((p, i) => `${(i / (prices.length - 1)) * 100},${38 - ((p - min) / span) * 36}`)
  return { line: `M${coords.join(' L')}`, area: `M0,40 L${coords.join(' L')} L100,40 Z` }
})

const format = (n: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(n)
function percent(n: number) {
  return `${n >= 0
    ? '+'
    : ''}${(n * 100).toFixed(1)} %`
}

const unit = computed(() => roundPrice(wildLevel.highestWildLevel))
const stakes = computed(() => [1, 5, 20].map(n => n * unit.value))
const gain = computed(() => games.etronValue - games.etronInvested)

const feedback = ref('')
function buy(amount: number) {
  if (games.buyEtron(amount))
    feedback.value = t('components.pc.EtronCoin.bought')
}
function sell() {
  const proceeds = games.sellEtron()
  if (proceeds) {
    feedback.value = t('components.pc.EtronCoin.sold', {
      amount: format(proceeds),
    })
  }
}

/** Text of a post: a variant picked from its time, so it never changes. */
function postText(post: EtronPost): string {
  const variant = (Math.floor(post.at / 1000) % 3) + 1
  if (post.event === 'migration')
    return t(`components.pc.EtronCoin.posts.migration.${variant}`)
  return t(`components.pc.EtronCoin.posts.${post.event}.${variant}`)
}
</script>

<template>
  <div class="tiny-scrollbar h-full min-h-0 flex flex-col gap-3 overflow-y-auto bg-gray-950 p-3 text-gray-100">
    <header class="flex flex-wrap items-end justify-between gap-2">
      <div class="flex items-center gap-2">
        <span class="h-10 w-10 flex items-center justify-center rounded-full from-amber-300 to-amber-700 bg-gradient-to-br text-amber-950 shadow-lg ring-2 ring-amber-400/50">
          <span class="i-mdi:emoticon-poop h-6 w-6" aria-hidden="true" />
        </span>
        <span class="flex flex-col">
          <span class="text-sm text-gray-400">{{ t('components.pc.EtronCoin.pair') }}</span>
          <span class="flex items-baseline gap-2">
            <span class="text-2xl font-bold tabular-nums">{{ format(games.etronPrice) }}</span>
            <span class="text-sm font-semibold tabular-nums" :class="rising ? 'text-emerald-400' : 'text-rose-400'">{{ percent(change) }}</span>
          </span>
        </span>
      </div>
      <span class="text-xs text-gray-400">{{ t('components.pc.EtronCoin.live') }}</span>
    </header>

    <svg
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      class="h-32 w-full shrink-0 rounded-lg bg-gray-900 sm:h-40"
      role="img"
      :aria-label="t('components.pc.EtronCoin.chart', { change: percent(change) })"
    >
      <defs>
        <linearGradient id="etrc-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" :stop-color="rising ? '#34d399' : '#fb7185'" stop-opacity="0.45" />
          <stop offset="1" :stop-color="rising ? '#34d399' : '#fb7185'" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path :d="chart.area" fill="url(#etrc-fill)" />
      <path :d="chart.line" fill="none" :stroke="rising ? '#34d399' : '#fb7185'" stroke-width="1.2" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
    </svg>

    <section class="grid grid-cols-3 gap-2 rounded-lg bg-gray-900 p-2 text-center" :aria-label="t('components.pc.EtronCoin.wallet')">
      <div class="flex flex-col">
        <span class="text-[11px] text-gray-400">{{ t('components.pc.EtronCoin.tokens') }}</span>
        <span class="font-bold tabular-nums">{{ format(games.etronTokens) }}</span>
      </div>
      <div class="flex flex-col items-center">
        <span class="text-[11px] text-gray-400">{{ t('components.pc.EtronCoin.value') }}</span>
        <UiCurrencyAmount :amount="games.etronValue" currency="shlagidolar" class="font-bold" />
      </div>
      <div class="flex flex-col">
        <span class="text-[11px] text-gray-400">{{ t('components.pc.EtronCoin.gain') }}</span>
        <span class="font-bold tabular-nums" :class="!games.etronTokens ? '' : gain >= 0 ? 'text-emerald-400' : 'text-rose-400'">
          {{ games.etronTokens ? `${gain >= 0 ? '+' : ''}${format(gain)}` : '–' }}
        </span>
      </div>
    </section>

    <div class="flex flex-wrap items-center gap-2">
      <UiButton
        v-for="amount in stakes"
        :key="amount"
        size="sm"
        native-type="button"
        class="flex items-center gap-1"
        :disabled="game.shlagidolar < amount"
        @click="buy(amount)"
      >
        {{ t('components.pc.EtronCoin.buy') }}
        <UiCurrencyAmount :amount="amount" currency="shlagidolar" />
      </UiButton>
      <UiButton
        size="sm"
        tone="danger"
        native-type="button"
        :disabled="!games.etronTokens"
        @click="sell"
      >
        {{ t('components.pc.EtronCoin.sell') }}
      </UiButton>
    </div>
    <p class="text-[11px] text-gray-400 leading-snug">
      {{ t('components.pc.EtronCoin.disclaimer', { fee: Math.round(ETRC_FEE * 100) }) }}
    </p>
    <p class="min-h-4 text-xs text-amber-300" role="status">
      {{ feedback }}
    </p>

    <section class="flex flex-col gap-2" :aria-label="t('components.pc.EtronCoin.feed')">
      <h3 class="text-sm font-bold">
        {{ t('components.pc.EtronCoin.feed') }}
      </h3>
      <p v-if="!games.etronPosts.length" class="text-xs text-gray-400">
        {{ t('components.pc.EtronCoin.quiet') }}
      </p>
      <article
        v-for="post in games.etronPosts"
        :key="`${post.at}-${post.event}`"
        class="flex gap-2 rounded-lg bg-gray-900 p-2"
      >
        <PcAvatar :character="etronMuscle" class="h-9 w-9 shrink-0" />
        <div class="min-w-0 flex flex-col gap-0.5">
          <span class="flex items-center gap-1 text-xs">
            <span class="font-bold">{{ etronMuscle.name }}</span>
            <span class="i-mdi:check-decagram h-3.5 w-3.5 text-sky-400" role="img" :aria-label="t('components.pc.EtronCoin.verified')" />
            <span class="text-gray-400">· {{ chatTime.short(post.at) }}</span>
          </span>
          <p class="text-sm leading-snug">
            {{ postText(post) }}
          </p>
          <p v-if="post.lost" class="text-xs text-rose-400 font-semibold">
            {{ t('components.pc.EtronCoin.lost', { n: format(post.lost) }) }}
          </p>
          <span class="text-[11px] text-gray-400 tabular-nums">
            {{ t(`components.pc.EtronCoin.events.${post.event}`) }} · {{ format(post.price) }}
          </span>
        </div>
      </article>
    </section>
  </div>
</template>
