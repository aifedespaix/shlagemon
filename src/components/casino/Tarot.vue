<script setup lang="ts">
import type { TarotBid, TarotCard, TarotSuit } from '~/utils/casino/tarot'
import type { TarotState } from '~/utils/casino/tarotGame'
import { wait } from '~/utils/casino/anim'
import { drawOpponents, opponentById } from '~/utils/casino/opponents'
import {
  discardable,
  isTrump,
  suitCard,
  sumPoints,
  TAROT_BID_MULT,
  TAROT_DEPOSIT_MULT,
  TAROT_STAKES,
  TAROT_SUITS,
} from '~/utils/casino/tarot'
import {
  aiStep,
  callKing,
  canBid,
  doDiscard,
  handStrength,
  legalCards,
  placeBid,
  playCard,
} from '~/utils/casino/tarotGame'

/**
 * Tarot à cinq avec appel du roi, contre quatre personnages tirés au sort. Le joueur
 * est toujours le siège 0. Le store garde la donne (un rechargement la retrouve) ;
 * ici on ne fait que dérouler les coups des personnages, avec pauses, sons et répliques.
 */
const emit = defineEmits<{
  (e: 'result', payload: { bet: number, payout: number }): void
  (e: 'goCounter'): void
}>()
const casino = useCasinoStore()
const { t } = useI18n()
const sfx = usePcSfx()
const { say } = useCasinoLines()

const SYMBOLS: Record<TarotSuit, string> = { h: '♥', d: '♦', s: '♠', c: '♣' }
const stake = ref<number>(TAROT_STAKES[1])
const table = ref<string[]>(drawOpponents(4))
const rules = ref(false)
const lastTrickOpen = ref(false)
const abandoning = ref(false)
const picked = ref<TarotCard | null>(null)
const discardSel = ref<TarotCard[]>([])
const speech = ref<{ id: string | null, text: string } | null>(null)
const showLast = ref(false)
const notice = ref('')
const shake = ref<TarotCard | null>(null)
const life = { alive: true }
let driving = false
onBeforeUnmount(() => {
  life.alive = false
})

const s = computed<TarotState | null>(() => casino.tarot)
const deposit = computed(() => stake.value * TAROT_DEPOSIT_MULT)
const canStart = computed(() => casino.chips >= deposit.value)
const myTurn = computed(() => !!s.value && s.value.turn === 0 && s.value.phase !== 'done')
const finished = computed(() => s.value?.phase === 'done')

function opp(p: number) {
  return opponentById((s.value?.opponents ?? table.value)[p - 1])
}
function seatName(p: number): string {
  return p === 0
    ? t('components.casino.Tarot.you')
    : opp(p).character.name
}
function bidLabel(b: number | null): string {
  if (b === null)
    return ''
  return b === 0
    ? t('components.casino.Tarot.bidName.0')
    : t(`components.casino.Tarot.bidName.${b}`)
}
function seatTag(p: number): string {
  const st = s.value
  if (!st)
    return ''
  if (st.phase === 'bid') {
    return st.bids[p] === null
      ? (st.turn === p
          ? '…'
          : '')
      : bidLabel(st.bids[p])
  }
  if (p === st.taker)
    return `${t('components.casino.Tarot.taker')} · ${bidLabel(st.bid)}`
  if (st.allyRevealed && p === st.ally && p !== st.taker)
    return t('components.casino.Tarot.ally')
  if (p === 0 && st.ally === 0 && !st.allyRevealed)
    return t('components.casino.Tarot.allySecret')
  return ''
}

/** Pli affiché : le pli en cours, ou le dernier pendant la courte pause qui suit sa levée. */
const shownTrick = computed(() => {
  const st = s.value
  if (!st)
    return []
  return showLast.value ? st.lastTrick : st.trick
})
const trickCardOf = (p: number) => shownTrick.value.find(x => x.player === p)?.card
const dogShown = computed(() => {
  const st = s.value
  return !!st && st.bid === 1 && st.phase === 'play' && st.trickNo === 0 && !st.trick.length
})

const hand = computed(() => s.value?.hands[0] ?? [])
const cols = computed(() => Math.max(1, Math.ceil(hand.value.length / 2)))
const legal = computed(() => {
  const st = s.value
  return st && st.phase === 'play' && st.turn === 0 && !showLast.value
    ? new Set(legalCards(st, 0))
    : null
})
const discardOk = computed(() => s.value?.phase === 'discard'
  ? new Set(discardable(hand.value))
  : null)
const strength = computed(() => Math.round(handStrength(hand.value)))
const honorPoints = computed(() => sumPoints(hand.value))
function kingsOwned(suit: TarotSuit) {
  return hand.value.includes(suitCard(suit, 14))
    ? 1
    : 0
}
const bids: TarotBid[] = [0, 1, 2, 3, 4]

function isDogCard(c: TarotCard) {
  return s.value?.phase === 'discard' && s.value.dog.includes(c)
}

function cardState(c: TarotCard): 'ok' | 'off' {
  if (legal.value) {
    return legal.value.has(c)
      ? 'ok'
      : 'off'
  }
  if (discardOk.value) {
    return discardOk.value.has(c)
      ? 'ok'
      : 'off'
  }
  return 'ok'
}

function speak(p: number, kind: string) {
  const o = opponentById((s.value?.opponents ?? [])[p - 1])
  speech.value = {
    id: o.id,
    text: say(o.id, 'tarot', kind),
  }
}

interface Snap { trickNo: number, ally: boolean, phase: string, redeals: number, bid: number }
function snap(st: TarotState): Snap {
  return {
    trickNo: st.trickNo,
    ally: st.allyRevealed,
    phase: st.phase,
    redeals: st.redeals,
    bid: st.bid,
  }
}

/** Sons, répliques et pauses après un coup (humain ou personnage). */
async function react(before: Snap, who: number, kind: 'bid' | 'discard' | 'call' | 'card', value?: number) {
  const st = s.value
  if (!st)
    return
  if (kind === 'bid') {
    sfx.play('bjChip')
    if (who !== 0 && value !== undefined) {
      speak(who, value === 0
        ? 'pass'
        : 'take')
    }
    if (st.redeals > before.redeals) {
      notice.value = t('components.casino.Tarot.redeal')
      sfx.play('bjDeal')
    }
    else if (st.phase !== 'bid' && before.phase === 'bid') {
      sfx.play('trKing')
      notice.value = t('components.casino.Tarot.contract', {
        who: seatName(st.taker as number),
        bid: bidLabel(st.bid),
      })
    }
  }
  else if (kind === 'discard') {
    sfx.play('bjFlip')
  }
  else if (kind === 'call') {
    sfx.play('czStep')
    if (st.calledSuit) {
      notice.value = t('components.casino.Tarot.called', {
        who: seatName(st.taker as number),
        suit: SYMBOLS[st.calledSuit],
      })
    }
  }
  else {
    const played = st.trickNo > before.trickNo
      ? st.lastTrick[st.lastTrick.length - 1]
      : st.trick[st.trick.length - 1]
    sfx.play(played && isTrump(played.card)
      ? 'trTrump'
      : 'bjFlip')
    if (st.allyRevealed && !before.ally && st.ally !== st.taker) {
      await wait(250)
      sfx.play('trKing')
      notice.value = t('components.casino.Tarot.allyRevealed', {
        who: seatName(st.ally as number),
      })
    }
    if (st.trickNo > before.trickNo) {
      showLast.value = true
      await wait(1000)
      sfx.play('trTrick')
      showLast.value = false
    }
  }
  if (st.phase === 'done' && st.result) {
    const r = st.result
    sfx.play(r.chips > 0
      ? 'bjWin'
      : r.chips < 0
        ? 'bjLose'
        : 'bjPush')
    const takerWon = r.score.won
    const t0 = st.taker as number
    if (t0 !== 0) {
      const o = opp(t0)
      speech.value = {
        id: o.id,
        text: say(o.id, 'tarot', takerWon ? 'win' : 'lose'),
      }
    }
    emit('result', {
      bet: st.deposit,
      payout: Math.max(0, st.deposit + r.chips),
    })
  }
}

/** Déroule les coups des personnages jusqu'au prochain tour du joueur. */
async function drive() {
  if (driving)
    return
  driving = true
  try {
    while (life.alive && casino.tarot && casino.tarot.turn !== 0 && casino.tarot.phase !== 'done') {
      await wait(casino.tarot.phase === 'play'
        ? 700
        : 850)
      if (!life.alive || !casino.tarot)
        return
      const before = snap(casino.tarot)
      const who = casino.tarot.turn
      const bidBefore = casino.tarot.bids[who]
      const act = casino.tarotRun(st => aiStep(st))
      if (!act)
        return
      const value = act.kind === 'bid'
        ? (casino.tarot!.bids[who] ?? bidBefore ?? 0)
        : undefined
      // Une donne rejouée a effacé les enchères : on lit alors la dernière passe.
      await react(before, who, act.kind, act.kind === 'bid' && casino.tarot!.redeals > before.redeals
        ? 0
        : value)
    }
  }
  finally {
    driving = false
  }
}

async function start() {
  if (!canStart.value || !casino.tarotStart(stake.value, table.value))
    return
  sfx.play('bjDeal')
  notice.value = ''
  speech.value = null
  picked.value = null
  discardSel.value = []
  await wait(500)
  drive()
}

function reroll() {
  sfx.play('czPick')
  table.value = drawOpponents(4)
}

function doBid(b: TarotBid) {
  const st = s.value
  if (!st || !myTurn.value || !canBid(st, b))
    return
  const before = snap(st)
  casino.tarotRun(x => placeBid(x, b))
  react(before, 0, 'bid', b).then(drive)
}

function toggleDiscard(c: TarotCard) {
  if (!discardOk.value?.has(c)) {
    sfx.play('czDeny')
    return
  }
  sfx.play('czPick')
  discardSel.value = discardSel.value.includes(c)
    ? discardSel.value.filter(x => x !== c)
    : discardSel.value.length < 3
      ? [...discardSel.value, c]
      : discardSel.value
}

function confirmDiscard() {
  const st = s.value
  if (!st || discardSel.value.length !== 3)
    return
  const before = snap(st)
  casino.tarotRun(x => doDiscard(x, [...discardSel.value]))
  discardSel.value = []
  react(before, 0, 'discard')
}

function chooseKing(suit: TarotSuit) {
  const st = s.value
  if (!st)
    return
  const before = snap(st)
  casino.tarotRun(x => callKing(x, suit))
  react(before, 0, 'call').then(drive)
}

function tapCard(c: TarotCard) {
  if (s.value?.phase === 'discard') {
    toggleDiscard(c)
    return
  }
  if (!legal.value)
    return
  if (!legal.value.has(c)) {
    sfx.play('czDeny')
    shake.value = c
    setTimeout(() => (shake.value = null), 350)
    return
  }
  if (picked.value === c) {
    play()
    return
  }
  sfx.play('czPick')
  picked.value = c
}

function play() {
  const st = s.value
  const c = picked.value
  if (!st || c === null || !legal.value?.has(c))
    return
  picked.value = null
  const before = snap(st)
  casino.tarotRun(x => playCard(x, c))
  react(before, 0, 'card').then(drive)
}

function again() {
  casino.tarotLeave()
  table.value = drawOpponents(4)
  notice.value = ''
  speech.value = null
}

function close() {
  casino.tarotLeave()
}

onMounted(() => {
  if (casino.tarot && !casino.tarotPaid)
    drive()
})

const resultLines = computed(() => {
  const r = s.value?.result
  const st = s.value
  if (!r || !st)
    return null
  return {
    taker: seatName(st.taker as number),
    bid: bidLabel(st.bid),
    pts: r.score.points,
    needed: r.score.needed,
    oudlers: r.score.oudlers,
    diff: Math.round(r.score.diff),
    petit: r.score.petitAuBout,
    ally: st.ally !== null && st.ally !== st.taker
      ? seatName(st.ally)
      : null,
    net: r.chips,
    back: Math.max(0, st.deposit + r.chips),
  }
})

const phaseHint = computed(() => {
  const st = s.value
  if (!st)
    return ''
  if (st.phase === 'bid') {
    return myTurn.value
      ? t('components.casino.Tarot.hint.bidYou')
      : t('components.casino.Tarot.hint.bidOther', {
          who: seatName(st.turn),
        })
  }
  if (st.phase === 'discard')
    return t('components.casino.Tarot.hint.discard', { n: discardSel.value.length })
  if (st.phase === 'call') {
    return st.taker === 0
      ? t('components.casino.Tarot.hint.callYou')
      : t('components.casino.Tarot.hint.callOther', {
          who: seatName(st.taker as number),
        })
  }
  if (st.phase === 'play') {
    return myTurn.value
      ? t('components.casino.Tarot.hint.playYou')
      : t('components.casino.Tarot.hint.playOther', {
          who: seatName(st.turn),
        })
  }
  return ''
})
</script>

<template>
  <div class="tarot mx-auto max-w-2xl w-full flex flex-col gap-2">
    <!-- Choix de la table -->
    <div v-if="!s" class="felt flex flex-col gap-3 rounded-2xl p-3 text-white">
      <p class="text-sm leading-snug">
        {{ t('components.casino.Tarot.pitch') }}
      </p>
      <div class="flex items-start gap-1">
        <CasinoSeat :name="t('components.casino.Tarot.you')" :tag="t('components.casino.Tarot.youTag')" />
        <CasinoSeat v-for="id in table" :id="id" :key="id" :name="opponentById(id).character.name" :tag="t(`components.casino.Tarot.style.${opponentById(id).style}`)" />
      </div>
      <button type="button" class="ghost-btn" @click="reroll">
        <span class="i-mdi:dice-multiple h-5 w-5" aria-hidden="true" />
        {{ t('components.casino.Tarot.reroll') }}
      </button>
      <div>
        <p class="mb-1 text-xs font-semibold tracking-wide uppercase">
          {{ t('components.casino.Tarot.stake') }}
        </p>
        <div class="grid grid-cols-4 gap-2">
          <button
            v-for="v in TAROT_STAKES"
            :key="v"
            type="button"
            class="stake-btn"
            :class="{ on: stake === v }"
            :aria-pressed="stake === v"
            @click="stake = v; sfx.play('bjChip')"
          >
            {{ v }}
          </button>
        </div>
        <p class="mt-1.5 text-xs text-emerald-100">
          {{ t('components.casino.Tarot.depositInfo', { deposit, cap: deposit }) }}
        </p>
      </div>
      <UiButton v-if="canStart" variant="plain" size="lg" class="w-full" @click="start">
        {{ t('components.casino.Tarot.deal', { n: deposit }) }}
      </UiButton>
      <UiButton v-else variant="tonal" size="lg" class="w-full" @click="emit('goCounter')">
        {{ t('components.casino.Tarot.noChips', { n: deposit }) }}
      </UiButton>
      <button type="button" class="link-btn" @click="rules = true">
        {{ t('components.casino.Tarot.rulesLink') }}
      </button>
    </div>

    <!-- Table de jeu -->
    <div v-else class="felt flex flex-col gap-2 rounded-2xl p-2 text-white">
      <div class="flex items-center justify-between gap-2 text-xs">
        <span class="font-semibold">
          <template v-if="s.phase === 'play' || s.phase === 'done'">{{ t('components.casino.Tarot.trick', { n: Math.min(s.trickNo + 1, 15) }) }}</template>
          <template v-else>{{ t('components.casino.Tarot.deal0') }}</template>
        </span>
        <span class="flex gap-1">
          <button v-if="s.lastTrick.length" type="button" class="mini-btn" @click="lastTrickOpen = true">
            {{ t('components.casino.Tarot.lastTrick') }}
          </button>
          <button v-if="!finished" type="button" class="mini-btn" @click="abandoning = true">
            {{ t('components.casino.Tarot.abandon') }}
          </button>
          <button type="button" class="mini-btn" :aria-label="t('components.casino.Tarot.rulesLink')" @click="rules = true">
            ?
          </button>
        </span>
      </div>

      <div class="flex items-start gap-0.5">
        <CasinoSeat
          v-for="p in 5"
          :id="p === 1 ? undefined : s.opponents[p - 2]"
          :key="p"
          :name="seatName(p - 1)"
          :tag="seatTag(p - 1)"
          :active="s.turn === p - 1 && s.phase !== 'done'"
          :dealer="s.dealer === p - 1"
        />
      </div>

      <!-- Pli en cours (ou chien montré) -->
      <div v-if="s.phase === 'play' || s.phase === 'done' || dogShown" class="trick flex items-center justify-around">
        <template v-if="dogShown">
          <span class="trick-label">{{ t('components.casino.Tarot.dog') }}</span>
          <CasinoTarotCard v-for="c in s.dog" :key="c" :card="c" style="--tw: 2.4rem" />
        </template>
        <template v-else>
          <div v-for="p in 5" :key="p" class="slot">
            <CasinoTarotCard v-if="trickCardOf(p - 1) !== undefined" :key="`${p}-${trickCardOf(p - 1)}`" :card="trickCardOf(p - 1) as number" class="drop-in" style="--tw: 2.5rem" />
            <span v-else class="slot-empty" />
          </div>
        </template>
      </div>

      <p v-if="speech || notice" class="bubble" role="status" aria-live="polite">
        <template v-if="notice">
          {{ notice }}
        </template>
        <template v-else-if="speech">
          <b>{{ opponentById(speech.id as string).character.name }} :</b> {{ speech.text }}
        </template>
      </p>
      <p class="text-center text-xs text-amber-100">
        {{ phaseHint }}
      </p>

      <!-- Main du joueur -->
      <div v-if="s.phase !== 'done'" class="hand" :style="{ '--cols': cols }">
        <button
          v-for="c in hand"
          :key="c"
          type="button"
          class="hand-card"
          :class="{
            'is-off': cardState(c) === 'off',
            'is-picked': picked === c || discardSel.includes(c),
            'is-dog': isDogCard(c),
            'is-shake': shake === c,
          }"
          :aria-pressed="picked === c || discardSel.includes(c)"
          :disabled="s.phase === 'bid' || s.phase === 'call'"
          @click="tapCard(c)"
        >
          <CasinoTarotCard :card="c" />
        </button>
      </div>

      <!-- Actions selon la phase -->
      <div v-if="s.phase === 'bid'" class="flex flex-col gap-1.5">
        <p class="text-center text-xs text-emerald-100">
          {{ t('components.casino.Tarot.strength', { n: strength, pts: honorPoints }) }}
        </p>
        <button type="button" class="act-btn w-full" :disabled="!myTurn" @click="doBid(0)">
          {{ bidLabel(0) }}
        </button>
        <div class="grid grid-cols-4 gap-1.5">
          <button
            v-for="b in bids.slice(1)"
            :key="b"
            type="button"
            class="act-btn bid"
            :disabled="!myTurn || !canBid(s, b)"
            @click="doBid(b)"
          >
            <span class="leading-tight">{{ bidLabel(b) }}</span>
            <small>×{{ TAROT_BID_MULT[b] }}</small>
          </button>
        </div>
      </div>

      <div v-else-if="s.phase === 'discard'" class="flex flex-col gap-1.5">
        <UiButton variant="plain" size="lg" class="w-full" :disabled="discardSel.length !== 3" @click="confirmDiscard">
          {{ t('components.casino.Tarot.discardGo', { n: discardSel.length }) }}
        </UiButton>
      </div>

      <div v-else-if="s.phase === 'call' && s.taker === 0" class="grid grid-cols-2 gap-1.5">
        <button v-for="suit in TAROT_SUITS" :key="suit" type="button" class="act-btn king" @click="chooseKing(suit)">
          <span :class="suit === 'h' || suit === 'd' ? 'text-red-300' : 'text-white'" class="text-xl">{{ SYMBOLS[suit] }}</span>
          {{ t('components.casino.Tarot.kingOf', { suit: t(`components.casino.Tarot.suit.${suit}`) }) }}
          <small>{{ kingsOwned(suit) ? t('components.casino.Tarot.kingMine') : t('components.casino.Tarot.kingNot') }}</small>
        </button>
      </div>

      <UiButton v-else-if="s.phase === 'play'" variant="plain" size="lg" class="w-full" :disabled="picked === null || !myTurn" @click="play">
        {{ picked === null ? t('components.casino.Tarot.pickOne') : t('components.casino.Tarot.playIt') }}
      </UiButton>

      <!-- Décompte -->
      <div v-else-if="finished && resultLines" class="result flex flex-col gap-2">
        <h3 class="text-center text-lg font-bold" :class="resultLines.net > 0 ? 'text-amber-200' : resultLines.net < 0 ? 'text-red-200' : ''">
          {{ resultLines.net > 0 ? t('components.casino.Tarot.won', { n: resultLines.net }) : resultLines.net < 0 ? t('components.casino.Tarot.lost', { n: -resultLines.net }) : t('components.casino.Tarot.even') }}
        </h3>
        <ul class="text-sm leading-snug">
          <li>{{ t('components.casino.Tarot.res.contract', { who: resultLines.taker, bid: resultLines.bid }) }}</li>
          <li v-if="resultLines.ally">
            {{ t('components.casino.Tarot.res.ally', { who: resultLines.ally }) }}
          </li>
          <li v-else>
            {{ t('components.casino.Tarot.res.solo') }}
          </li>
          <li>{{ t('components.casino.Tarot.res.points', { pts: resultLines.pts, needed: resultLines.needed, oudlers: resultLines.oudlers }) }}</li>
          <li :class="resultLines.diff >= 0 ? 'text-amber-200' : 'text-red-200'">
            {{ resultLines.diff >= 0 ? t('components.casino.Tarot.res.made', { n: resultLines.diff }) : t('components.casino.Tarot.res.failed', { n: -resultLines.diff }) }}
          </li>
          <li v-if="resultLines.petit">
            {{ resultLines.petit > 0 ? t('components.casino.Tarot.res.petitFor') : t('components.casino.Tarot.res.petitAgainst') }}
          </li>
          <li>{{ t('components.casino.Tarot.res.back', { n: resultLines.back, deposit: s.deposit }) }}</li>
        </ul>
        <div class="grid grid-cols-2 gap-2">
          <UiButton variant="tonal" size="lg" @click="close">
            {{ t('components.casino.Tarot.leaveTable') }}
          </UiButton>
          <UiButton v-if="casino.chips >= deposit" variant="plain" size="lg" @click="again">
            {{ t('components.casino.Tarot.again') }}
          </UiButton>
          <UiButton v-else variant="plain" size="lg" @click="emit('goCounter')">
            {{ t('components.casino.Tarot.noChipsShort') }}
          </UiButton>
        </div>
      </div>
    </div>

    <UiModal v-model="rules" :title="t('components.casino.Tarot.rulesTitle')" size="md">
      <ul class="list-disc pl-5 text-sm leading-relaxed">
        <li v-for="n in 8" :key="n">
          {{ t(`components.casino.Tarot.rule${n}`) }}
        </li>
      </ul>
    </UiModal>

    <UiModal v-model="abandoning" :title="t('components.casino.Tarot.abandonTitle')" size="sm">
      <p class="text-sm">
        {{ t('components.casino.Tarot.abandonText', { n: s?.deposit ?? 0 }) }}
      </p>
      <template #footer>
        <div class="grid grid-cols-2 gap-2">
          <UiButton variant="tonal" size="lg" @click="abandoning = false">
            {{ t('components.casino.Tarot.stay') }}
          </UiButton>
          <UiButton variant="plain" tone="danger" size="lg" @click="abandoning = false; sfx.play('bjLose'); close()">
            {{ t('components.casino.Tarot.abandonGo') }}
          </UiButton>
        </div>
      </template>
    </UiModal>

    <UiModal v-model="lastTrickOpen" :title="t('components.casino.Tarot.lastTrick')" size="sm">
      <div v-if="s" class="flex flex-wrap justify-center gap-3">
        <div v-for="p in s.lastTrick" :key="p.player" class="flex flex-col items-center gap-1 text-xs">
          <CasinoTarotCard :card="p.card" style="--tw: 3rem" />
          <span :class="{ 'font-bold': p.player === s.lastWinner }">{{ seatName(p.player) }}</span>
        </div>
      </div>
    </UiModal>
  </div>
</template>

<style scoped>
.felt {
  background: #0f6b45;
  border: 3px solid #0a4a30;
}
.trick {
  min-height: 3.9rem;
  border-radius: 0.75rem;
  background: #0b5a3a;
  padding: 0.25rem;
}
.trick-label {
  font-size: 0.7rem;
  font-weight: 700;
  color: #e6c86a;
}
.slot {
  display: flex;
  flex: 1;
  justify-content: center;
}
.slot-empty {
  display: block;
  width: 2.5rem;
  height: 3.75rem;
  border: 2px dashed #ffffff33;
  border-radius: 0.4rem;
}
.drop-in {
  animation: drop-in 0.25s ease-out;
}
@keyframes drop-in {
  from {
    transform: translateY(-14px) scale(0.9);
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .drop-in {
    animation: none;
  }
}
.bubble {
  border-radius: 0.75rem;
  background: #fff7d6;
  color: #3a2c00;
  padding: 0.35rem 0.6rem;
  font-size: 0.8rem;
  line-height: 1.25;
}
.hand {
  --tw: min(3.5rem, calc((100cqw - (var(--cols) - 1) * 0.2rem) / var(--cols)));
  container-type: inline-size;
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  gap: 0.35rem 0.2rem;
  justify-items: center;
}
.hand-card {
  display: block;
  min-height: 0;
  border-radius: 0.4rem;
  padding: 0;
  transition:
    transform 0.12s,
    opacity 0.12s,
    box-shadow 0.12s;
}
.hand-card:focus-visible {
  outline: 3px solid #ffe27a;
  outline-offset: 2px;
}
.hand-card.is-off {
  opacity: 0.4;
  filter: grayscale(0.6);
}
.hand-card.is-picked {
  transform: translateY(-0.5rem);
  box-shadow: 0 0 0 3px #ffe27a;
}
.hand-card.is-dog {
  box-shadow: 0 0 0 2px #7ad0ff;
}
.hand-card.is-shake {
  animation: shake 0.3s;
}
@keyframes shake {
  25% {
    transform: translateX(-3px);
  }
  75% {
    transform: translateX(3px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .hand-card.is-shake {
    animation: none;
  }
}
.act-btn {
  display: flex;
  min-height: 2.9rem;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  border: 2px solid #d4a017;
  border-radius: 0.75rem;
  background: #0b4a31;
  color: #fff;
  font-weight: 700;
  transition:
    background 0.12s,
    transform 0.12s;
}
.act-btn small {
  font-size: 0.7rem;
  color: #e6c86a;
  font-weight: 600;
}
.act-btn:hover:not(:disabled) {
  background: #11603f;
}
.act-btn:active:not(:disabled) {
  transform: scale(0.97);
}
.act-btn:disabled {
  opacity: 0.35;
}
.act-btn.bid {
  flex-direction: column;
  gap: 0;
  padding: 0.2rem;
  font-size: 0.78rem;
  text-align: center;
  min-height: 3.1rem;
}
.act-btn.king {
  flex-wrap: wrap;
  flex-direction: column;
  gap: 0;
}
.stake-btn {
  min-height: 2.75rem;
  border: 2px solid #ffffff44;
  border-radius: 9999px;
  background: #0b4a31;
  font-weight: 800;
  color: #fff;
}
.stake-btn.on {
  border-color: #ffe27a;
  background: #d4a017;
  color: #2b2100;
}
.ghost-btn,
.link-btn {
  display: flex;
  min-height: 2.75rem;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  border: 1px solid #ffffff44;
  border-radius: 0.75rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: #fff;
}
.link-btn {
  border: 0;
  text-decoration: underline;
  font-weight: 500;
}
.mini-btn {
  min-height: 2rem;
  min-width: 2rem;
  border: 1px solid #ffffff55;
  border-radius: 0.5rem;
  padding: 0 0.5rem;
  font-weight: 700;
  color: #fff;
}
.result {
  border-top: 1px solid #ffffff33;
  padding-top: 0.5rem;
}
</style>
