<script setup lang="ts">
import type { TarotBid, TarotCard, TarotSuit } from '~/utils/casino/tarot'
import type { TarotState } from '~/utils/casino/tarotGame'
import { wait } from '~/utils/casino/anim'
import { drawOpponents, opponentById } from '~/utils/casino/opponents'
import {
  countOudlers,
  discardable,
  isTrump,
  suitCard,
  sumPoints,
  TAROT_BID_MULT,
  TAROT_DEPOSIT_MULT,
  TAROT_NEEDED,
  TAROT_STAKES,
  TAROT_SUITS,
} from '~/utils/casino/tarot'
import {
  adviseBid,
  adviseCall,
  adviseDiscard,
  aiStep,
  callKing,
  canBid,
  chooseCard,
  doDiscard,
  handStrength,
  legalCards,
  placeBid,
  playCard,
} from '~/utils/casino/tarotGame'
import { formatCompact, formatExact } from '~/utils/formatCompact'
import { isMotionReduced } from '~/utils/motion'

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
// La table en cours garde son enjeu : on rejoue au même montant après être passé au hall.
const stake = ref<number>(casino.tarot?.stake ?? TAROT_STAKES[1])
const table = ref<string[]>(drawOpponents(4))
const rules = ref(false)
const lastTrickOpen = ref(false)
const abandoning = ref(false)
const picked = ref<TarotCard | null>(null)
const discardSel = ref<TarotCard[]>([])
const talk = useTableTalk()
const menuOpen = ref(false)
const logOpen = ref(false)
const helpOpen = ref(false)
const adviceOn = ref(false)
/** Personnage en train de réfléchir, et le temps avant son coup. */
const thinking = ref<number | null>(null)
const sweeping = ref(false)
const trickRow = ref<HTMLElement | null>(null)
const showLast = ref(false)
const shake = ref<TarotCard | null>(null)
const life = { alive: true }
let driving = false
/** Temps avant le coup d'un personnage, puis temps de voir une annonce de la donne ou un pli levé. */
const THINK_MS = 400
const NEWS_MS = 900
const TRICK_MS = 700
const SWEEP_MS = 300
/** Pause réelle (pas une animation) : le jeu reste lisible même avec « réduire les animations ». */
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))
onBeforeUnmount(() => {
  life.alive = false
})

const s = computed<TarotState | null>(() => casino.tarot)
const deposit = computed(() => stake.value * TAROT_DEPOSIT_MULT)
const minStake = TAROT_STAKES[0]
const maxStake = computed(() => Math.floor(casino.chips / TAROT_DEPOSIT_MULT))
const tooSmall = computed(() => stake.value < minStake)
const canStart = computed(() => !tooSmall.value && casino.chips >= deposit.value)
const { locale } = useI18n()
/** Montants engagés : au jeton près. Montants à la table : abrégés pour tenir. */
const exact = (n: number) => formatExact(n, locale.value)
const short = (n: number) => formatCompact(n, locale.value)
const myTurn = computed(() => !!s.value && s.value.turn === 0 && s.value.phase !== 'done')
const finished = computed(() => s.value?.phase === 'done')
/** Sortie par la barre du bas du casino : abandon avec confirmation tant qu'une donne est en cours. */
defineExpose({
  canForfeit: computed(() => !!s.value && !finished.value),
  requestLeave: () => {
    abandoning.value = true
  },
})
/** Écran court : « Jouer » passe sur la ligne de consigne, le texte s'efface. */
const tight = useMediaQuery('(max-width: 639px) and (max-height: 800px), (max-height: 700px)')
const teamsOpen = ref(false)
/** Replié en jeu (une ligne + barre) : le déplier décalerait la table. Ouvert seul au décompte. */
watch(() => s.value?.phase, (ph) => {
  teamsOpen.value = ph === 'done'
}, { immediate: true })

/** Équipes et points de la donne : l'allié n'apparaît qu'une fois connu du joueur. */
const teams = computed(() => {
  const st = s.value
  if (!st || st.taker === null || (st.phase !== 'play' && st.phase !== 'done'))
    return null
  const done = st.phase === 'done' && !!st.result
  const known = done || st.allyRevealed || st.ally === 0
  const attackIds = [st.taker]
  if (known && st.ally !== null && st.ally !== st.taker)
    attackIds.push(st.ally)
  const member = (p: number) => ({
    p,
    name: seatName(p),
    id: p === 0
      ? undefined
      : st.opponents[p - 1],
    role: p === st.taker
      ? 'taker' as const
      : p === st.ally
        ? 'ally' as const
        : undefined,
    delta: done ? st.result!.deltas[p] : undefined,
  })
  const cards = attackIds.flatMap(p => st.piles[p])
  const attackPts = done
    ? st.result!.score.points
    : sumPoints(cards)
  const oudlers = done
    ? st.result!.score.oudlers
    : countOudlers(cards)
  return {
    attack: attackIds.map(member),
    defense: known
      ? [0, 1, 2, 3, 4].filter(p => !attackIds.includes(p)).map(member)
      : [],
    attackPts,
    defensePts: 91 - attackPts,
    needed: TAROT_NEEDED[oudlers],
    oudlers,
    hidden: !known,
    mySide: attackIds.includes(0)
      ? 'attack' as const
      : 'defense' as const,
    done,
  }
})

/** Camp d'un siège vu du joueur, dès que les équipes sont connues. */
function sideOf(p: number): 'ally' | 'foe' | undefined {
  const tm = teams.value
  if (!tm || tm.hidden)
    return undefined
  const attacks = (seat: number) => tm.attack.some(m => m.p === seat)
  return attacks(p) === attacks(0)
    ? 'ally'
    : 'foe'
}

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

const winnerSeat = computed(() => showLast.value && s.value
  ? s.value.lastWinner
  : null)
const winnerPoints = computed(() => sumPoints((s.value?.lastTrick ?? []).map(p => p.card).filter(c => c !== 77)))
const winnerCaption = computed(() => {
  const w = winnerSeat.value
  if (w === null)
    return ''
  return w === 0
    ? t('components.casino.Tarot.youWinTrick', { n: winnerPoints.value })
    : t('components.casino.Tarot.winTrick', {
        who: seatName(w),
        n: winnerPoints.value,
      })
})

/** Décalage d'une carte du pli vers le portrait du vainqueur (glissement). */
function sweepStyle(p: number): Record<string, string> {
  const w = winnerSeat.value
  if (!sweeping.value || w === null || isMotionReduced())
    return {}
  const width = trickRow.value?.offsetWidth ?? 300
  const dx = w === 0
    ? 0
    : ((w - 0.5) / 4 - (p + 0.5) / 5) * width
  const dy = w === 0
    ? 150
    : -170
  return { '--dx': `${dx}px`, '--dy': `${dy}px` }
}

const hand = computed(() => s.value?.hands[0] ?? [])
const handRows = computed(() => {
  const h = hand.value
  const half = Math.ceil(h.length / 2)
  return [
    h.slice(0, half),
    h.slice(half),
  ]
})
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

/** Conseil du moment, jamais appliqué tout seul. */
const advice = computed(() => {
  const st = s.value
  if (!adviceOn.value || !st || !myTurn.value)
    return null
  if (st.phase === 'bid') {
    const a = adviseBid(st)
    return {
      kind: 'bid' as const,
      bid: a.bid,
      cards: [] as TarotCard[],
      suit: null,
      text: t(`components.casino.Tarot.advice.bid.${a.bid}`, { n: a.strength }),
    }
  }
  if (st.phase === 'discard') {
    return {
      kind: 'discard' as const,
      bid: null,
      cards: adviseDiscard(st),
      suit: null,
      text: t('components.casino.Tarot.advice.discard'),
    }
  }
  if (st.phase === 'call') {
    const suit = adviseCall(st)
    return {
      kind: 'call' as const,
      bid: null,
      cards: [] as TarotCard[],
      suit,
      text: t('components.casino.Tarot.advice.call', {
        suit: t(`components.casino.Tarot.suit.${suit}`),
      }),
    }
  }
  if (st.phase === 'play' && !showLast.value) {
    const c = chooseCard(st, 0, () => 0.5)
    return {
      kind: 'card' as const,
      bid: null,
      cards: [c.card],
      suit: null,
      text: t(`components.casino.Tarot.advice.card.${c.reason}`),
    }
  }
  return null
})
watch(() => [s.value?.phase, s.value?.turn, s.value?.trickNo], () => {
  adviceOn.value = false
})
function toggleAdvice() {
  adviceOn.value = !adviceOn.value
  sfx.play('czPick')
}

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
  talk.say(o.id, o.character.name, say(o.id, 'tarot', kind))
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
      talk.say(null, '', t('components.casino.Tarot.redeal'))
      sfx.play('bjDeal')
    }
    else if (st.phase !== 'bid' && before.phase === 'bid') {
      sfx.play('trKing')
      talk.say(null, '', t(st.taker === 0
        ? 'components.casino.Tarot.contractYou'
        : 'components.casino.Tarot.contract', {
        who: seatName(st.taker as number),
        bid: bidLabel(st.bid),
      }))
      await sleep(NEWS_MS)
    }
  }
  else if (kind === 'discard') {
    sfx.play('bjFlip')
  }
  else if (kind === 'call') {
    sfx.play('czStep')
    if (st.calledSuit) {
      talk.say(null, '', t(st.taker === 0
        ? 'components.casino.Tarot.calledYou'
        : 'components.casino.Tarot.called', {
        who: seatName(st.taker as number),
        suit: t(`components.casino.Tarot.suit.${st.calledSuit}`),
      }))
      // Le joueur a le roi appelé : il connaît son camp dès maintenant.
      if (st.ally === 0 && st.taker !== 0)
        sfx.play('trKing')
      await sleep(NEWS_MS)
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
      talk.say(null, '', t('components.casino.Tarot.allyRevealed', {
        who: seatName(st.ally as number),
      }))
    }
    if (st.trickNo > before.trickNo) {
      showLast.value = true
      sfx.play('czPick')
      await sleep(TRICK_MS)
      sweeping.value = true
      sfx.play('trTrick')
      await wait(SWEEP_MS)
      sweeping.value = false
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
      talk.say(o.id, o.character.name, say(o.id, 'tarot', takerWon ? 'win' : 'lose'))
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
      thinking.value = casino.tarot.turn
      await sleep(THINK_MS)
      thinking.value = null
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
    thinking.value = null
    driving = false
  }
}

async function start() {
  if (!canStart.value || !casino.tarotStart(stake.value, table.value))
    return
  sfx.play('bjDeal')
  talk.clear()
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
  talk.clear()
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
  <div class="tarot mx-auto max-w-2xl w-full flex flex-col gap-2 lg:max-w-3xl">
    <!-- Choix de la table -->
    <div v-if="!s" class="felt setup flex flex-col gap-3 rounded-2xl p-3 text-white">
      <p class="text-sm leading-snug [@media(max-height:700px)]:hidden">
        {{ t('components.casino.Tarot.pitch') }}
      </p>
      <div class="flex items-start gap-1">
        <CasinoSeat :name="t('components.casino.Tarot.you')" :tag="t('components.casino.Tarot.youTag')" />
        <CasinoSeat v-for="id in table" :id="id" :key="id" :name="opponentById(id).character.name" :tag="t(`components.casino.Tarot.style.${opponentById(id).style}`)" />
      </div>
      <div class="flex items-center gap-2">
        <button type="button" class="ghost-btn flex-1 px-2" @click="reroll">
          <span class="i-mdi:dice-multiple h-5 w-5" aria-hidden="true" />
          {{ t('components.casino.Tarot.reroll') }}
        </button>
        <button type="button" class="link-btn shrink-0 px-2" @click="rules = true">
          {{ t('components.casino.Tarot.rulesLink') }}
        </button>
      </div>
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
        <CasinoStakeField v-model="stake" :max="maxStake" input-id="tarot-stake" class="mt-2" />
        <p v-if="tooSmall" class="mt-1.5 text-xs text-amber-200 font-semibold" role="alert">
          {{ t('components.casino.StakeField.tooSmall', { n: minStake }) }}
        </p>
        <p v-else class="mt-1.5 text-xs text-emerald-100">
          {{ t('components.casino.Tarot.depositInfo', { deposit: exact(deposit) }) }}
        </p>
      </div>
      <UiButton v-if="canStart || tooSmall" variant="plain" size="lg" class="w-full" :disabled="tooSmall" @click="start">
        {{ t('components.casino.Tarot.deal', { n: exact(Math.max(deposit, minStake * TAROT_DEPOSIT_MULT)) }) }}
      </UiButton>
      <UiButton v-else variant="plain" size="lg" class="w-full" @click="emit('goCounter')">
        {{ t('components.casino.Tarot.noChips', { n: exact(deposit) }) }}
      </UiButton>
    </div>

    <!-- Table de jeu -->
    <div v-else class="felt table-live flex flex-col gap-2 rounded-2xl p-2 text-white">
      <CasinoTarotTeams v-if="teams" v-model:open="teamsOpen" v-bind="teams" class="teams-float" />
      <div class="flex items-center justify-between gap-2">
        <span class="text-sm font-bold">
          <template v-if="s.phase === 'play' || s.phase === 'done'">{{ t('components.casino.Tarot.trick', { n: Math.min(s.trickNo + 1, 15) }) }}</template>
          <template v-else>{{ t('components.casino.Tarot.deal0') }}</template>
        </span>
        <span class="flex gap-1.5">
          <button type="button" class="mini-btn" :aria-label="t('components.casino.Tarot.history')" @click="logOpen = true">
            <span class="i-mdi:message-text-outline h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" class="mini-btn" :aria-label="t('components.casino.Tarot.rulesLink')" @click="rules = true">
            <span class="i-mdi:book-open-variant h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" class="mini-btn" :aria-label="t('components.casino.Tarot.menu')" @click="menuOpen = true">
            <span class="i-mdi:dots-horizontal h-5 w-5" aria-hidden="true" />
          </button>
        </span>
      </div>

      <div class="flex items-start gap-1">
        <CasinoSeat
          v-for="p in 4"
          :id="s.opponents[p - 1]"
          :key="p"
          :name="seatName(p)"
          :tag="seatTag(p)"
          :active="s.turn === p && s.phase !== 'done'"
          :dealer="s.dealer === p"
          :winner="winnerSeat === p"
          :win="winnerSeat === p ? `+${winnerPoints}` : undefined"
          :thinking="thinking === p"
          :side="sideOf(p)"
        />
      </div>

      <!-- Le conseil se pose sur la bulle : rien ne bouge quand on le demande. -->
      <div class="relative">
        <CasinoSpeech :talk="talk.current.value" />
        <button v-if="advice && myTurn && s.phase !== 'done'" type="button" class="advice-text" @click="toggleAdvice">
          <span role="status">{{ advice.text }}</span>
        </button>
      </div>

      <!-- Pli en cours (ou chien montré) -->
      <div v-if="s.phase === 'play' || s.phase === 'done' || dogShown" ref="trickRow" class="trick flex items-center justify-around">
        <template v-if="dogShown">
          <span class="trick-label">{{ t('components.casino.Tarot.dog') }}</span>
          <CasinoTarotCard v-for="c in s.dog" :key="c" :card="c" style="--tw: 2.6rem" />
        </template>
        <template v-else>
          <div v-for="p in 5" :key="p" class="slot">
            <CasinoTarotCard v-if="trickCardOf(p - 1) !== undefined" :key="`${p}-${trickCardOf(p - 1)}`" :card="trickCardOf(p - 1) as number" class="drop-in" :class="{ sweep: sweeping }" :style="{ '--tw': '2.6rem', ...sweepStyle(p - 1) }" />
            <span v-else class="slot-empty" />
            <small class="slot-name" :class="sideOf(p - 1)">{{ p === 1 ? t('components.casino.Tarot.you') : seatName(p - 1).split(' ')[0] }}</small>
          </div>
        </template>
      </div>

      <p v-if="winnerCaption" class="winner-caption" role="status">
        {{ winnerCaption }}
      </p>

      <!-- Ma main -->
      <div v-if="s.phase !== 'done'" class="flex items-center justify-between gap-2 text-xs">
        <CasinoThinking
          v-if="thinking"
          compact
          class="min-w-0 flex-1"
          :who="seatName(thinking)"
        />
        <span v-else-if="!(tight && s.phase === 'play' && picked !== null)" class="min-w-0 font-bold" :class="myTurn ? 'text-amber-200' : ''">{{ phaseHint }}</span>
        <UiButton v-else variant="plain" size="sm" class="flex-1" :disabled="!myTurn" @click="play">
          {{ t('components.casino.Tarot.playIt') }}
        </UiButton>
        <span class="flex shrink-0 items-center gap-1.5">
          <span v-if="seatTag(0) || sideOf(0)" class="me-tag" :class="sideOf(0)">{{ seatTag(0) || t('components.casino.Tarot.yourSide') }}</span>
          <button v-if="myTurn" type="button" class="advice-btn" :aria-pressed="adviceOn" :aria-label="t('components.casino.Tarot.adviceBtn')" @click="toggleAdvice">
            <span class="i-mdi:lightbulb-on-outline h-5 w-5" aria-hidden="true" />
          </button>
        </span>
      </div>
      <div v-if="s.phase !== 'done'" class="fan" :style="{ '--cols': Math.ceil(hand.length / 2) }">
        <div v-for="(row, ri) in handRows" :key="ri" class="fan-row">
          <button
            v-for="c in row"
            :key="c"
            type="button"
            class="hand-card"
            :class="{
              'is-off': cardState(c) === 'off',
              'is-picked': picked === c || discardSel.includes(c),
              'is-dog': isDogCard(c),
              'is-advice': advice?.cards.includes(c),
              'is-shake': shake === c,
            }"
            :aria-pressed="picked === c || discardSel.includes(c)"
            :disabled="s.phase === 'bid' || s.phase === 'call'"
            @click="tapCard(c)"
          >
            <CasinoTarotCard :card="c" />
          </button>
        </div>
      </div>

      <!-- Une seule zone d'action par phase, ancrée en bas de la table -->
      <div v-if="s.phase === 'bid'" class="bids mt-auto flex flex-col gap-1.5">
        <button type="button" class="act-btn w-full" :class="{ advised: advice?.bid === 0 }" :disabled="!myTurn" @click="doBid(0)">
          {{ bidLabel(0) }}
        </button>
        <div class="grid grid-cols-4 gap-1.5">
          <button
            v-for="b in bids.slice(1)"
            :key="b"
            type="button"
            class="act-btn bid"
            :class="{ advised: advice?.bid === b }"
            :disabled="!myTurn || !canBid(s, b)"
            @click="doBid(b)"
          >
            <span class="leading-tight">{{ bidLabel(b) }}</span>
            <small>×{{ TAROT_BID_MULT[b] }}</small>
          </button>
        </div>
        <button type="button" class="help-toggle" :aria-expanded="helpOpen" @click="helpOpen = !helpOpen">
          {{ t('components.casino.Tarot.help') }}
        </button>
        <p v-if="helpOpen" class="text-center text-xs text-emerald-100">
          {{ t('components.casino.Tarot.strength', { n: strength, pts: honorPoints }) }}
        </p>
      </div>

      <UiButton v-else-if="s.phase === 'discard'" variant="plain" size="lg" class="mt-auto w-full" :disabled="discardSel.length !== 3" @click="confirmDiscard">
        {{ t('components.casino.Tarot.discardGo', { n: discardSel.length }) }}
      </UiButton>

      <div v-else-if="s.phase === 'call' && s.taker === 0" class="kings grid grid-cols-2 mt-auto gap-1.5">
        <button v-for="suit in TAROT_SUITS" :key="suit" type="button" class="act-btn king" :class="{ advised: advice?.suit === suit }" @click="chooseKing(suit)">
          <span :class="suit === 'h' || suit === 'd' ? 'text-red-300' : 'text-white'" class="text-xl">{{ SYMBOLS[suit] }}</span>
          {{ t('components.casino.Tarot.kingOf', { suit: t(`components.casino.Tarot.suit.${suit}`) }) }}
          <small>{{ kingsOwned(suit) ? t('components.casino.Tarot.kingMine') : t('components.casino.Tarot.kingNot') }}</small>
        </button>
      </div>

      <UiButton v-else-if="s.phase === 'play' && !tight" variant="plain" size="lg" class="mt-auto w-full" :disabled="picked === null || !myTurn" @click="play">
        {{ picked === null ? t('components.casino.Tarot.pickOne') : t('components.casino.Tarot.playIt') }}
      </UiButton>

      <!-- Décompte -->
      <div v-else-if="finished && resultLines" class="result flex flex-col gap-2">
        <h3 class="text-center text-lg font-bold" :class="resultLines.net > 0 ? 'text-amber-200' : resultLines.net < 0 ? 'text-red-200' : ''">
          {{ resultLines.net > 0 ? t('components.casino.Tarot.won', { n: short(resultLines.net) }) : resultLines.net < 0 ? t('components.casino.Tarot.lost', { n: short(-resultLines.net) }) : t('components.casino.Tarot.even') }}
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
          <li>{{ t('components.casino.Tarot.res.back', { n: short(resultLines.back), deposit: short(s.deposit) }) }}</li>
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

    <!-- Menu de la table : tout ce qui est secondaire -->
    <UiModal v-model="menuOpen" :title="t('components.casino.Tarot.menu')" size="sm">
      <div class="flex flex-col gap-2">
        <UiButton variant="tonal" size="lg" @click="menuOpen = false; rules = true">
          {{ t('components.casino.Tarot.rulesLink') }}
        </UiButton>
        <UiButton variant="tonal" size="lg" :disabled="!s?.lastTrick.length" @click="menuOpen = false; lastTrickOpen = true">
          {{ t('components.casino.Tarot.lastTrick') }}
        </UiButton>
        <UiButton v-if="s && !finished" variant="outline" tone="danger" size="lg" @click="menuOpen = false; abandoning = true">
          {{ t('components.casino.Tarot.abandon') }}
        </UiButton>
      </div>
    </UiModal>

    <UiModal v-model="logOpen" :title="t('components.casino.Tarot.history')" size="sm">
      <CasinoTableLog :log="talk.log.value" />
    </UiModal>

    <UiModal v-model="rules" :title="t('components.casino.Tarot.rulesTitle')" size="md">
      <ul class="list-disc pl-5 text-sm leading-relaxed">
        <li v-for="n in 8" :key="n">
          {{ t(`components.casino.Tarot.rule${n}`) }}
        </li>
      </ul>
    </UiModal>

    <UiModal v-model="abandoning" :title="t('components.casino.Tarot.abandonTitle')" size="sm">
      <p class="text-sm">
        {{ t('components.casino.Tarot.abandonText', { n: exact(s?.deposit ?? 0) }) }}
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
.me-tag {
  border-radius: 9999px;
  background: #ffe27a;
  padding: 0.125rem 0.5rem;
  font-weight: 700;
  color: #2b2100;
}
.me-tag.ally,
.slot-name.ally {
  background: #7ab8ff;
  color: #06213f;
}
.me-tag.foe,
.slot-name.foe {
  background: #ff8a8a;
  color: #3d0707;
}
.slot-name.ally,
.slot-name.foe {
  border-radius: 9999px;
  padding-inline: 0.35rem;
  opacity: 1;
}
.felt {
  background: #0f6b45;
  border: 3px solid #0a4a30;
}
.trick {
  min-height: 4.6rem;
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
  flex-direction: column;
  align-items: center;
  min-width: 0;
}
.slot-empty {
  display: block;
  width: 2.6rem;
  height: 3.9rem;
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
html.reduce-motion .drop-in {
  animation: none;
}
.bubble {
  border-radius: 0.75rem;
  background: #fff7d6;
  color: #3a2c00;
  padding: 0.35rem 0.6rem;
  font-size: 0.8rem;
  line-height: 1.25;
}
.fan {
  --step: min(3.4rem, calc((100cqw - 0.2rem) / (var(--cols) * 0.72 + 0.28)));
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 0;
}
.fan-row {
  display: flex;
  justify-content: center;
}
.fan-row + .fan-row {
  margin-top: calc(var(--step) * -0.5);
}
.hand-card {
  --tw: var(--step);
  display: block;
  min-height: 0;
  flex-shrink: 0;
  border-radius: 0.4rem;
  padding: 0;
  transition:
    transform 0.12s,
    opacity 0.12s,
    box-shadow 0.12s;
}
.hand-card + .hand-card {
  margin-left: calc(var(--step) * -0.28);
}
.hand-card:focus-visible {
  outline: 3px solid #ffe27a;
  outline-offset: 2px;
  z-index: 3;
}
.hand-card.is-off {
  filter: grayscale(0.7) brightness(0.6);
}
.hand-card.is-picked {
  transform: translateY(-0.6rem);
  box-shadow: 0 0 0 3px #ffe27a;
  z-index: 2;
  position: relative;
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
html.reduce-motion .hand-card.is-shake {
  animation: none;
}
.sweep {
  transform: translate(var(--dx, 0), var(--dy, 0)) scale(0.45);
  opacity: 0;
  transition:
    transform 0.3s ease-in,
    opacity 0.3s ease-in;
}
html.reduce-motion .sweep {
  transition: opacity 0.2s;
  transform: none;
}
.winner-caption {
  text-align: center;
  font-size: 0.85rem;
  font-weight: 800;
  color: #ffe27a;
}
.hand-card.is-advice {
  box-shadow:
    0 0 0 3px #7dffb0,
    0 0 12px 2px #7dffb0aa;
  position: relative;
  z-index: 2;
}
.act-btn.advised {
  border-color: #7dffb0;
  box-shadow: 0 0 0 2px #7dffb0aa;
}
.advice-btn {
  display: flex;
  height: 2.25rem;
  width: 2.25rem;
  align-items: center;
  justify-content: center;
  border: 1px solid #ffe27a99;
  border-radius: 9999px;
  color: #ffe27a;
}
.teams-float {
  position: sticky;
  top: 0;
  z-index: 5;
  box-shadow: 0 4px 10px #0006;
}
.advice-btn[aria-pressed='true'] {
  background: #7dffb022;
}
.advice-text {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
  display: flex;
  min-height: 100%;
  align-items: center;
  text-align: left;
  border: 1px solid #ffe27a88;
  border-radius: 0.9rem;
  background: #0b3a27;
  padding: 0.35rem 0.6rem;
  font-size: 0.8rem;
  line-height: 1.3;
  color: #d6ffe6;
}
.help-toggle {
  min-height: 2rem;
  font-size: 0.75rem;
  text-decoration: underline;
  color: #d1fae5;
}
.slot-name {
  display: block;
  max-width: 3rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.6rem;
  color: #e6c86a;
  text-align: center;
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
  display: inline-flex;
  align-items: center;
  justify-content: center;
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
/*
 * Grand écran : table de hauteur stable (centrée, elle ne saute pas d'un coup à l'autre),
 * cartes plus grandes et main sur deux rangées sans recouvrement.
 */
@media (min-width: 1024px) and (min-height: 860px) {
  .table-live {
    min-height: 40rem;
  }
  .fan {
    --step: min(4.2rem, calc((100cqw - 0.2rem) / (var(--cols) * 0.72 + 0.28)));
  }
  .fan-row + .fan-row {
    margin-top: 0.4rem;
  }
}
/* Petits téléphones : la donne entière tient à l'écran. */
@media (max-width: 639px) and (max-height: 800px), (max-height: 700px) {
  .felt {
    gap: 0.3rem;
    padding: 0.35rem;
    --ring: 2.7rem;
  }
  .setup {
    gap: 0.45rem;
    padding: 0.6rem;
  }
  .felt :deep(.speech) {
    min-height: 2.7rem;
    padding: 0.2rem 0.5rem;
  }
  .felt :deep(.speech .face) {
    height: 2rem;
    width: 2rem;
  }
  .felt :deep(.speech .text-sm) {
    font-size: 0.75rem;
    line-height: 1.2;
  }
  .mini-btn,
  .advice-btn {
    min-height: 1.9rem;
    height: 1.9rem;
  }
  .fan {
    --step: min(2.9rem, calc((100cqw - 0.2rem) / (var(--cols) * 0.72 + 0.28)));
  }
  .trick {
    min-height: 4.2rem;
    padding: 0.15rem;
  }
  .act-btn {
    min-height: 2.5rem;
  }
  .act-btn.bid {
    min-height: 2.7rem;
    font-size: 0.7rem;
  }
  /* « Passe » rejoint la rangée des enchères. */
  .bids {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 0.25rem;
  }
  .bids > div {
    display: contents;
  }
  .help-toggle,
  .bids > p,
  .winner-caption {
    display: none;
  }
  .kings {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .trick {
    min-height: 3.4rem;
  }
  .trick :deep(.tarot-card),
  .trick .slot > * {
    --tw: 2.05rem !important;
  }
  .slot-empty {
    width: 2.05rem;
    height: 3.1rem;
  }
  .felt {
    gap: 0.2rem;
    --ring: 2.4rem;
  }
  .felt :deep(.speech) {
    min-height: 2.2rem;
  }
  .teams-float :deep(.bar) {
    display: none;
  }
  .teams-float :deep(.head) {
    min-height: 1.9rem;
    padding-block: 0.15rem;
  }
  .mini-btn,
  .advice-btn {
    min-height: 1.7rem;
    height: 1.7rem;
  }
  .felt .text-xs {
    line-height: 1.1;
  }
  .slot-name {
    line-height: 1.1;
  }
}
</style>
