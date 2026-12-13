<script setup lang="ts">
import type { Card } from '~/utils/casino/blackjack'
import {
  BJ_MAX_STAKE,
  BJ_MIN_STAKE,
  BJ_NATURAL_MULT,
  cardLabel,
  handValue,
} from '~/utils/casino/blackjack'

/**
 * Blackjack sur tapis vert. La main en cours est enregistrée : un rechargement
 * la retrouve telle quelle. Règles affichées, maison comprise.
 */
const emit = defineEmits<{ (e: 'result', payload: { bet: number, payout: number }): void, (e: 'goCounter'): void }>()
const casino = useCasinoStore()
const { t } = useI18n()

const STAKES = [5, 10, 25, 50, 100, 250]
const stake = ref(10)
const hand = computed(() => casino.bj)
const playing = computed(() => hand.value?.phase === 'player')
const done = computed(() => hand.value?.phase === 'done')
const reported = ref(casino.bj?.phase !== 'player')

const playerValue = computed(() => hand.value
  ? handValue(hand.value.player)
  : { total: 0, soft: false })
const dealerShown = computed<Card[]>(() => {
  if (!hand.value)
    return []
  return playing.value
    ? hand.value.dealer.slice(0, 1)
    : hand.value.dealer
})
const dealerValue = computed(() => handValue(dealerShown.value))
/** Figure fixe d'une carte à l'écran (la valeur 10 peut être 10, J, Q ou K). */
function face(card: Card, i: number) {
  return cardLabel(card, i + card)
}

const canDeal = computed(() => !playing.value && casino.chips >= stake.value)
const canDouble = computed(() => !!hand.value && playing.value && hand.value.player.length === 2 && casino.chips >= hand.value.stake)

function report() {
  const h = casino.bj
  if (h?.phase === 'done' && !reported.value) {
    reported.value = true
    emit('result', { bet: h.stake, payout: h.payout ?? 0 })
  }
}

function deal() {
  if (!canDeal.value)
    return
  reported.value = false
  casino.bjDeal(stake.value)
  report()
}
function hit() {
  casino.bjHit()
  report()
}
function stand() {
  casino.bjStand()
  report()
}
function double() {
  casino.bjDouble()
  report()
}

const outcomeKey = computed(() => hand.value?.outcome ?? '')
</script>

<template>
  <div class="grid gap-3" lg="grid-cols-[1fr_16rem]">
    <div class="flex flex-col gap-3 rounded-2xl bg-emerald-800 p-3 text-white">
      <section :aria-label="t('components.casino.Blackjack.dealer')">
        <h3 class="mb-1 text-sm font-semibold">
          {{ t('components.casino.Blackjack.dealer') }}
          <span v-if="dealerShown.length" class="ml-1 opacity-80">· {{ dealerValue.total }}</span>
        </h3>
        <div class="min-h-24 flex flex-wrap gap-2">
          <div
            v-for="(c, i) in dealerShown"
            :key="`d${i}`"
            class="card"
          >
            {{ face(c, i) }}
          </div>
          <div v-if="playing" class="card card-back" aria-label="carte cachée" />
          <p v-if="!hand" class="self-center text-sm opacity-80">
            {{ t('components.casino.Blackjack.empty') }}
          </p>
        </div>
      </section>
      <section :aria-label="t('components.casino.Blackjack.you')">
        <h3 class="mb-1 text-sm font-semibold">
          {{ t('components.casino.Blackjack.you') }}
          <span v-if="hand" class="ml-1 opacity-80">· {{ playerValue.total }}<template v-if="playerValue.soft && playing"> ({{ t('components.casino.Blackjack.soft') }})</template></span>
          <span v-if="hand" class="ml-2 rounded-full bg-amber-400 px-2 py-0.5 text-xs text-emerald-950">{{ t('components.casino.Blackjack.bet', { n: hand.stake }) }}</span>
        </h3>
        <div class="min-h-24 flex flex-wrap gap-2">
          <div v-for="(c, i) in hand?.player ?? []" :key="`p${i}`" class="card">
            {{ face(c, i + 2) }}
          </div>
        </div>
      </section>
      <p class="min-h-6 text-center font-bold" role="status" aria-live="polite">
        <template v-if="done && hand">
          {{ t(`components.casino.Blackjack.outcome.${outcomeKey}`, { n: hand.payout ?? 0 }) }}
        </template>
      </p>
      <div class="flex flex-wrap justify-center gap-2">
        <template v-if="playing">
          <UiButton type="primary" @click="hit">
            {{ t('components.casino.Blackjack.hit') }}
          </UiButton>
          <UiButton type="valid" @click="stand">
            {{ t('components.casino.Blackjack.stand') }}
          </UiButton>
          <UiButton variant="outline" :disabled="!canDouble" @click="double">
            {{ t('components.casino.Blackjack.double') }}
          </UiButton>
        </template>
        <UiButton v-else type="primary" :disabled="!canDeal" @click="deal">
          {{ done ? t('components.casino.Blackjack.again', { n: stake }) : t('components.casino.Blackjack.deal', { n: stake }) }}
        </UiButton>
      </div>
    </div>

    <div class="flex flex-col gap-3">
      <div>
        <p class="mb-1 text-sm font-semibold">
          {{ t('components.casino.Blackjack.stake') }}
        </p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="s in STAKES"
            :key="s"
            type="button"
            class="min-h-11 min-w-12 border-2 rounded-xl px-3 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-amber-500"
            :class="stake === s ? 'border-amber-500 bg-emerald-800 text-amber-100' : 'border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-800'"
            :aria-pressed="stake === s"
            :disabled="playing"
            @click="stake = s"
          >
            {{ s }}
          </button>
        </div>
        <UiButton v-if="casino.chips < stake && !playing" size="sm" variant="tonal" class="mt-2" @click="emit('goCounter')">
          {{ t('components.casino.Blackjack.noChips') }}
        </UiButton>
      </div>
      <details class="text-xs text-gray-600 dark:text-gray-300" open>
        <summary class="min-h-11 flex cursor-pointer items-center font-semibold">
          {{ t('components.casino.Blackjack.rules') }}
        </summary>
        <ul class="list-disc pl-5 leading-relaxed">
          <li>{{ t('components.casino.Blackjack.rule1') }}</li>
          <li>{{ t('components.casino.Blackjack.rule2', { x: BJ_NATURAL_MULT }) }}</li>
          <li>{{ t('components.casino.Blackjack.rule3') }}</li>
          <li>{{ t('components.casino.Blackjack.rule4', { min: BJ_MIN_STAKE, max: BJ_MAX_STAKE }) }}</li>
        </ul>
      </details>
    </div>
  </div>
</template>

<style scoped>
.card {
  display: flex;
  width: 3.5rem;
  height: 5rem;
  align-items: center;
  justify-content: center;
  border-radius: 0.5rem;
  background: #fff;
  color: #111827;
  font-size: 1.4rem;
  font-weight: 800;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.4);
}
.card-back {
  background: repeating-linear-gradient(45deg, #7f1d1d, #7f1d1d 6px, #991b1b 6px, #991b1b 12px);
  border: 2px solid #fff;
}
</style>
