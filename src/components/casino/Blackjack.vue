<script setup lang="ts">
import type { BjOutcome, Card } from '~/utils/casino/blackjack'
import { useMediaQuery } from '@vueuse/core'
import { animateTo, wait } from '~/utils/casino/anim'
import {
  BJ_MAX_STAKE,
  BJ_MIN_STAKE,
  BJ_NATURAL_MULT,
  handValue,
} from '~/utils/casino/blackjack'

/**
 * Blackjack sur tapis vert. Le store décide de tout avant l'animation et garde la
 * main en cours (un rechargement la retrouve telle quelle) : ici on ne fait que
 * révéler les cartes une à une, avec leurs sons.
 */
const emit = defineEmits<{ (e: 'result', payload: { bet: number, payout: number }): void, (e: 'goCounter'): void }>()
const casino = useCasinoStore()
const { t } = useI18n()
const sfx = usePcSfx()

const STAKES = [
  { v: 5, color: '#8a94a3' },
  { v: 10, color: '#2f7de1' },
  { v: 25, color: '#1f9d55' },
  { v: 50, color: '#d9372f' },
  { v: 100, color: '#22262e' },
  { v: 250, color: '#8e44c9' },
]
const stake = ref(10)
const hand = computed(() => casino.bj)
const playing = computed(() => hand.value?.phase === 'player')
const done = computed(() => hand.value?.phase === 'done')

// Ce qui est visible à l'écran (la main du store est déjà complète).
const pVis = ref(0)
const dVis = ref(0)
const holeUp = ref(false)
const outcomeShown = ref(false)
const busy = ref(false)
const reported = ref(true)
const table = ref<HTMLElement | null>(null)
const wide = useMediaQuery('(min-width: 1024px)')

const restored = casino.bj
if (restored) {
  pVis.value = restored.player.length
  dVis.value = restored.phase === 'player'
    ? 2
    : restored.dealer.length
  holeUp.value = restored.phase === 'done'
  outcomeShown.value = restored.phase === 'done'
  reported.value = true
}

const playerCards = computed<Card[]>(() => hand.value?.player.slice(0, pVis.value) ?? [])
const dealerCards = computed<Card[]>(() => hand.value?.dealer.slice(0, dVis.value) ?? [])
const dealerUp = computed(() => dealerCards.value.filter((_, i) => i !== 1 || holeUp.value))
const playerValue = computed(() => handValue(playerCards.value))
const dealerValue = computed(() => handValue(dealerUp.value))
const playerBust = computed(() => playerValue.value.total > 21)

const canDeal = computed(() => !busy.value && !playing.value && casino.chips >= stake.value)
const canDealDouble = computed(() => !busy.value && done.value && stake.value * 2 <= BJ_MAX_STAKE && casino.chips >= stake.value * 2)
const canDouble = computed(() => !busy.value && !!hand.value && playing.value && hand.value.player.length === 2 && casino.chips >= hand.value.stake)

const outcome = computed<BjOutcome | undefined>(() => outcomeShown.value ? hand.value?.outcome : undefined)
const tone = computed(() => {
  switch (outcome.value) {
    case 'blackjack':
    case 'win': return 'win'
    case 'push': return 'push'
    default: return outcome.value ? 'lose' : ''
  }
})

async function pace(ms: number) {
  await wait(ms)
}

async function flipHole() {
  const el = table.value?.querySelector<HTMLElement>('[data-hole]')
  sfx.play('bjFlip')
  await animateTo(el, [
    { transform: 'scaleX(1)' },
    { transform: 'scaleX(0.05)' },
  ], { duration: 130 })
  holeUp.value = true
  await nextTick()
  await animateTo(table.value?.querySelector<HTMLElement>('[data-hole]'), [
    { transform: 'scaleX(0.05)' },
    { transform: 'scaleX(1)' },
  ], { duration: 130 })
}

/** Dévoile la fin de main : carte cachée, tirages du croupier, puis résultat. */
async function reveal() {
  const h = casino.bj
  if (!h)
    return
  await pace(350)
  if (!holeUp.value)
    await flipHole()
  while (dVis.value < h.dealer.length) {
    await pace(480)
    dVis.value++
    sfx.play('bjDeal')
  }
  await pace(380)
  finish()
}

function finish() {
  const h = casino.bj
  if (!h || h.phase !== 'done')
    return
  outcomeShown.value = true
  busy.value = false
  sfx.play(h.outcome === 'blackjack'
    ? 'bjNatural'
    : h.outcome === 'win'
      ? 'bjWin'
      : h.outcome === 'push'
        ? 'bjPush'
        : 'bjLose')
  if (!reported.value) {
    reported.value = true
    emit('result', { bet: h.stake, payout: h.payout ?? 0 })
  }
}

async function deal() {
  if (!canDeal.value)
    return
  busy.value = true
  reported.value = false
  outcomeShown.value = false
  holeUp.value = false
  pVis.value = 0
  dVis.value = 0
  const h = casino.bjDeal(stake.value)
  if (!h) {
    busy.value = false
    return
  }
  sfx.play('bjChip')
  await pace(250)
  for (const step of ['p', 'd', 'p', 'd']) {
    if (step === 'p')
      pVis.value++
    else
      dVis.value++
    sfx.play('bjDeal')
    await pace(260)
  }
  if (casino.bj?.phase === 'done')
    await reveal()
  else
    busy.value = false
}

async function hit() {
  if (busy.value || !playing.value)
    return
  busy.value = true
  casino.bjHit()
  pVis.value = casino.bj?.player.length ?? pVis.value
  sfx.play('bjDeal')
  await pace(420)
  if (casino.bj?.phase === 'done')
    await reveal()
  else
    busy.value = false
}

async function stand() {
  if (busy.value || !playing.value)
    return
  busy.value = true
  sfx.play('czTab')
  casino.bjStand()
  await reveal()
}

async function double() {
  if (!canDouble.value)
    return
  busy.value = true
  sfx.play('bjChip')
  casino.bjDouble()
  pVis.value = casino.bj?.player.length ?? pVis.value
  sfx.play('bjDeal')
  await pace(450)
  await reveal()
}

function pick(v: number) {
  if (playing.value || busy.value)
    return
  stake.value = v
  sfx.play('bjChip')
}
function doubleStake() {
  stake.value = Math.min(BJ_MAX_STAKE, stake.value * 2)
  void deal()
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-3" lg="grid-cols-[minmax(0,1fr)_18rem]">
    <!-- Le tapis -->
    <div ref="table" class="felt flex flex-col gap-1 rounded-3xl p-3 text-white" md="p-4">
      <section :aria-label="t('components.casino.Blackjack.dealer')" class="row">
        <h3 class="who">
          {{ t('components.casino.Blackjack.dealer') }}
          <span v-if="dealerUp.length" class="total">{{ dealerValue.total }}</span>
        </h3>
        <TransitionGroup name="deal" tag="div" class="hand" :class="{ 'hand-tight': dealerCards.length > 4 }">
          <div v-for="(c, i) in dealerCards" :key="`d${i}`" :data-hole="i === 1 ? '' : undefined">
            <CasinoPlayingCard :value="c" :seed="i" :down="i === 1 && !holeUp" />
          </div>
          <p v-if="!hand" key="empty" class="hint">
            {{ t('components.casino.Blackjack.empty') }}
          </p>
        </TransitionGroup>
      </section>

      <div class="mid-row" role="status" aria-live="polite">
        <span v-if="hand && !outcome" class="bet-pill">
          <span class="dot" />{{ t('components.casino.Blackjack.bet', { n: hand.stake }) }}
        </span>
        <span v-else-if="outcome && hand" class="result" :class="`result-${tone}`">
          {{ t(`components.casino.Blackjack.outcome.${outcome}`, { n: hand.payout ?? 0 }) }}
        </span>
      </div>

      <section :aria-label="t('components.casino.Blackjack.you')" class="row">
        <TransitionGroup name="deal" tag="div" class="hand" :class="{ 'hand-tight': playerCards.length > 4 }">
          <div v-for="(c, i) in playerCards" :key="`p${i}`">
            <CasinoPlayingCard :value="c" :seed="i + 5" />
          </div>
        </TransitionGroup>
        <h3 class="who">
          {{ t('components.casino.Blackjack.you') }}
          <span v-if="playerCards.length" class="total" :class="{ bust: playerBust }">
            {{ playerValue.total }}<template v-if="playerValue.soft && playing"> · {{ t('components.casino.Blackjack.soft') }}</template>
          </span>
        </h3>
      </section>
    </div>

    <div class="flex flex-col gap-3" lg="justify-center">
      <!-- Mise : jetons à toucher -->
      <div>
        <p class="mb-1 text-sm font-semibold">
          {{ t('components.casino.Blackjack.stake') }}
        </p>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="s in STAKES"
            :key="s.v"
            type="button"
            class="chip-btn"
            :class="{ 'chip-on': stake === s.v }"
            :style="{ '--c': s.color }"
            :aria-pressed="stake === s.v"
            :aria-label="`${s.v}`"
            :disabled="playing || busy"
            @click="pick(s.v)"
          >
            {{ s.v }}
          </button>
        </div>
        <UiButton v-if="casino.chips < stake && !playing" size="sm" variant="tonal" class="mt-2" @click="emit('goCounter')">
          {{ t('components.casino.Blackjack.noChips') }}
        </UiButton>
      </div>

      <!-- Actions -->
      <div class="flex flex-col gap-2">
        <div v-if="playing" class="grid grid-cols-3 gap-2">
          <UiButton type="primary" class="min-h-12" :disabled="busy" @click="hit">
            {{ t('components.casino.Blackjack.hit') }}
          </UiButton>
          <UiButton type="valid" class="min-h-12" :disabled="busy" @click="stand">
            {{ t('components.casino.Blackjack.stand') }}
          </UiButton>
          <UiButton variant="outline" class="min-h-12" :disabled="!canDouble" @click="double">
            {{ t('components.casino.Blackjack.double') }}
          </UiButton>
        </div>
        <div v-else class="grid gap-2" :class="done ? 'grid-cols-[1fr_auto]' : ''">
          <UiButton type="primary" class="min-h-12" :disabled="!canDeal" @click="deal">
            {{ done ? t('components.casino.Blackjack.again', { n: stake }) : t('components.casino.Blackjack.deal', { n: stake }) }}
          </UiButton>
          <UiButton v-if="done" variant="outline" class="min-h-12" :disabled="!canDealDouble" @click="doubleStake">
            {{ t('components.casino.Blackjack.againDouble', { n: Math.min(BJ_MAX_STAKE, stake * 2) }) }}
          </UiButton>
        </div>
      </div>

      <details class="text-xs text-gray-600 dark:text-gray-300" :open="wide">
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
.felt {
  --card-w: 3.1rem;
  background: #0f6b45;
  border: 3px solid #0a4a30;
  min-height: 19rem;
}
@media (min-width: 768px) {
  .felt {
    --card-w: 4.8rem;
  }
}
@media (min-width: 1024px) and (min-height: 860px) {
  .felt {
    min-height: 30rem;
    justify-content: space-between;
  }
}
.row {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.who {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  opacity: 0.95;
}
.total {
  border-radius: 9999px;
  background: #fff;
  color: #0a4a30;
  padding: 0 0.55rem;
  font-size: 0.9rem;
  font-weight: 800;
  letter-spacing: 0;
}
.total.bust {
  background: #d9372f;
  color: #fff;
}
.hand {
  display: flex;
  min-height: calc(var(--card-w) * 1.4);
  align-items: center;
}
.hand {
  gap: 0.4rem;
}
.hand-tight {
  gap: 0;
}
.hand-tight > div + div {
  margin-left: -1.1rem;
}
.hint {
  font-size: 0.85rem;
  opacity: 0.85;
}
.mid-row {
  display: flex;
  min-height: 2.6rem;
  align-items: center;
  justify-content: center;
  border-top: 1px dashed #ffffff44;
  border-bottom: 1px dashed #ffffff44;
  margin: 0.3rem 0;
}
.bet-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  border-radius: 9999px;
  background: #00000040;
  padding: 0.15rem 0.7rem;
  font-size: 0.85rem;
  font-weight: 700;
}
.dot {
  width: 0.9rem;
  height: 0.9rem;
  border-radius: 9999px;
  background: #e8b23a;
  border: 2px dashed #fff;
}
.result {
  border-radius: 0.75rem;
  padding: 0.25rem 0.9rem;
  text-align: center;
  font-size: 0.95rem;
  font-weight: 800;
}
.result-win {
  background: #ffd34d;
  color: #3a2a00;
}
.result-push {
  background: #e5e7eb;
  color: #1f2937;
}
.result-lose {
  background: #7f1d1d;
  color: #fff;
}
.chip-btn {
  display: inline-flex;
  width: 2.6rem;
  height: 2.6rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: var(--c);
  color: #fff;
  font-size: 0.85rem;
  font-weight: 800;
  border: 2px dashed #ffffffcc;
  outline: 3px solid var(--c);
  outline-offset: -1px;
  transition: transform 0.12s;
}
.chip-btn:disabled {
  opacity: 0.5;
}
.chip-on {
  transform: translateY(-3px);
  box-shadow: 0 0 0 3px #e8b23a;
}
.chip-btn:focus-visible {
  box-shadow: 0 0 0 3px #e8b23a;
}
.deal-enter-active {
  transition:
    transform 0.28s cubic-bezier(0.2, 0.8, 0.3, 1),
    opacity 0.2s;
}
.deal-enter-from {
  opacity: 0;
  transform: translate(2.5rem, -2rem) rotate(8deg);
}
</style>
