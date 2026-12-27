<script setup lang="ts">
import type { PokerActionKind, PokerState } from '~/utils/casino/pokerGame'
import UiModal from '~/components/ui/Modal.vue'
import { wait } from '~/utils/casino/anim'
import { drawOpponents, opponentById } from '~/utils/casino/opponents'
import { bestHand, blindsFor, POKER_BUY_INS } from '~/utils/casino/poker'
import {
  act,
  advisePoker,
  aiDecide,
  legalActions,
  quitTable,
  startHand,
  totalPot,
} from '~/utils/casino/pokerGame'
import { formatCompact, formatExact } from '~/utils/formatCompact'

/**
 * Poker Texas hold'em à cinq contre des personnages qui bluffent, relancent et
 * commentent. Le tapis de départ est retiré à l'assise ; la partie s'arrête quand le
 * tapis est vide, triplé, ou quand le joueur se lève.
 */
const emit = defineEmits<{
  (e: 'result', payload: { bet: number, payout: number }): void
  (e: 'goCounter'): void
}>()
const casino = useCasinoStore()
const { t } = useI18n()
const sfx = usePcSfx()
const { say } = useCasinoLines()

// La table en cours garde son tapis : on rejoue au même montant après être passé au hall.
const buyIn = ref<number>(casino.poker?.buyIn ?? POKER_BUY_INS[1])
const table = ref<string[]>(drawOpponents(4))
const rules = ref(false)
const leaving = ref(false)
const raising = ref(false)
const raiseTo = ref(0)
const confirmAllIn = ref(false)
const talk = useTableTalk()
/** Personnage en train de réfléchir, et le temps avant son coup. */
const thinking = ref<{ seat: number, ms: number, turn: number } | null>(null)
let turns = 0
const menuOpen = ref(false)
const logOpen = ref(false)
const adviceOn = ref(false)
const potFly = ref(false)
const life = { alive: true }
let driving = false
onBeforeUnmount(() => {
  life.alive = false
})

const s = computed<PokerState | null>(() => casino.poker)
const minBuyIn = POKER_BUY_INS[0]
const tooSmall = computed(() => buyIn.value < minBuyIn)
/** Écran trop court pour le sélecteur sur le tapis : la relance s'ouvre en feuille. */
const phone = useMediaQuery('(max-width: 639px), (max-height: 960px)')
const canStart = computed(() => !tooSmall.value && casino.chips >= buyIn.value)
const { locale } = useI18n()
/** Montants engagés : au jeton près. Montants à la table : abrégés pour tenir. */
const exact = (n: number) => formatExact(n, locale.value)
const short = (n: number) => formatCompact(n, locale.value)
const blinds = computed(() => blindsFor(s.value?.buyIn ?? buyIn.value))
const myTurn = computed(() => !!s.value && !s.value.between && s.value.turn === 0 && !s.value.over)
const legal = computed(() => s.value && myTurn.value
  ? legalActions(s.value, 0)
  : null)
const pot = computed(() => s.value
  ? totalPot(s.value)
  : 0)
const over = computed(() => s.value?.over ?? null)
/** Quête en cours et tapis en bénéfice : se lever maintenant la valide. */
const canCashQuest = computed(() => casino.pokerQuest && !!s.value && s.value.stacks[0] > s.value.buyIn)
/** Sortie par la barre du bas du casino : se lever avec confirmation tant que la partie dure. */
defineExpose({
  canForfeit: computed(() => !!s.value && !s.value.over),
  requestLeave: () => {
    leaving.value = true
  },
})

function seatName(p: number) {
  return p === 0
    ? t('components.casino.Poker.you')
    : opponentById((s.value?.opponents ?? table.value)[p - 1]).character.name
}

const ACTION_KEYS: Record<PokerActionKind, string> = {
  fold: 'fold',
  check: 'check',
  call: 'call',
  raise: 'raise',
  allin: 'allin',
}
function seatTag(p: number): string {
  const st = s.value
  if (!st)
    return ''
  if (!st.inHand[p]) {
    return st.stacks[p] <= 0
      ? t('components.casino.Poker.out')
      : ''
  }
  if (st.folded[p])
    return t('components.casino.Poker.folded')
  const a = st.lastAction[p]
  if (!a)
    return ''
  const k = t(`components.casino.Poker.act.${ACTION_KEYS[a.kind]}`)
  return a.amount > 0 && a.kind !== 'allin' && st.bets[p] > 0
    ? `${k} ${short(st.bets[p])}`
    : k
}

const handName = computed(() => {
  const st = s.value
  if (!st || !st.hole[0]?.length || st.folded[0])
    return ''
  if (st.board.length < 3)
    return ''
  return t(`components.casino.Poker.cat.${bestHand([
    ...st.hole[0],
    ...st.board,
  ]).category}`)
})

const boardSlots = computed(() => Array.from({ length: 5 }, (_, i) => s.value?.board[i]))

function speak(id: string, kind: string) {
  talk.say(id, opponentById(id).character.name, say(id, 'poker', kind))
}

/** Conseil du moment : l'action suggérée et son explication courte. Jamais appliqué seul. */
const advice = computed(() => {
  const st = s.value
  if (!adviceOn.value || !st || !myTurn.value)
    return null
  const a = advisePoker(st, 0)
  return {
    kind: a.action.kind,
    to: a.action.to,
    text: t(`components.casino.Poker.advice.${a.reason}`, { strength: a.strength, odds: a.odds }),
  }
})
function toggleAdvice() {
  adviceOn.value = !adviceOn.value
  sfx.play('czTab')
}
const winners = computed(() => (s.value?.between && s.value.result
  ? s.value.result.winners
  : []))

/** Réaction sonore et verbale à une action. */
function react(p: number, kind: PokerActionKind, bluff: boolean) {
  const st = s.value
  if (!st)
    return
  if (kind === 'fold')
    sfx.play('pkFold')
  else if (kind === 'check')
    sfx.play('pkKnock')
  else if (kind === 'allin')
    sfx.play('pkAllIn')
  else
    sfx.play('bjChip')
  if (p === 0)
    return
  const id = st.opponents[p - 1]
  const talk = {
    raise: 0.75,
    allin: 1,
    call: 0.3,
    check: 0.25,
    fold: 0.5,
  }[kind]
  if (Math.random() > talk)
    return
  const tell = (kind === 'raise' || kind === 'allin') && Math.random() < (bluff ? 0.3 : 0.08)
  speak(id, tell
    ? 'tell'
    : kind === 'allin'
      ? 'allin'
      : kind)
}

function afterHand() {
  const st = s.value
  if (!st?.result)
    return
  const r = st.result
  potFly.value = true
  setTimeout(() => (potFly.value = false), 1200)
  if (r.net[0] > 0)
    sfx.play('pkPot')
  else if (r.net[0] < 0)
    sfx.play('bjLose')
  const rival = r.winners.find(w => w !== 0)
  if (rival !== undefined && r.net[0] <= 0) {
    speak(st.opponents[rival - 1], 'win')
  }
  else if (r.net[0] > 0) {
    const idx = st.inHand.findIndex((x, i) => i !== 0 && x && !st.folded[i] && !r.winners.includes(i))
    const loser = st.opponents[(idx > 0
      ? idx
      : 1) - 1]
    speak(loser, 'lose')
  }
  if (st.over) {
    emit('result', {
      bet: st.buyIn,
      payout: st.stacks[0],
    })
  }
}

async function drive() {
  if (driving)
    return
  driving = true
  try {
    while (life.alive && casino.poker && !casino.poker.between && casino.poker.turn !== 0 && !casino.poker.over) {
      const seat = casino.poker.turn
      thinking.value = { seat, ms: talk.remaining() + 450, turn: ++turns }
      await talk.settle()
      await wait(450)
      thinking.value = null
      const st = casino.poker
      if (!life.alive || !st || st.between)
        return
      const p = st.turn
      const d = aiDecide(st, p)
      casino.pokerRun(x => act(x, d.action, d.bluff))
      react(p, d.action.kind, d.bluff)
      if (casino.poker?.between)
        afterHand()
    }
  }
  finally {
    thinking.value = null
    driving = false
  }
}

async function nextHand() {
  if (!casino.poker)
    return
  talk.clear()
  adviceOn.value = false
  raising.value = false
  confirmAllIn.value = false
  if (!casino.pokerRun(x => startHand(x)))
    return
  sfx.play('bjDeal')
  if (casino.poker?.between) {
    afterHand()
    return
  }
  await wait(450)
  drive()
}

async function sitDown() {
  if (!casino.pokerStart(buyIn.value, table.value))
    return
  sfx.play('czStep')
  await nextHand()
}

function play(kind: PokerActionKind, to?: number) {
  if (!myTurn.value)
    return
  casino.pokerRun(x => act(x, { kind, to }))
  react(0, kind, false)
  raising.value = false
  confirmAllIn.value = false
  adviceOn.value = false
  if (casino.poker?.between)
    afterHand()
  else
    drive()
}

function openRaise() {
  const l = legal.value
  if (!l || !l.minRaiseTo)
    return
  sfx.play('czTab')
  raiseTo.value = advice.value?.kind === 'raise' && advice.value.to
    ? Math.max(l.minRaiseTo, Math.min(l.maxTo, advice.value.to))
    : l.minRaiseTo
  raising.value = true
}

function tapAllIn() {
  if (!confirmAllIn.value) {
    confirmAllIn.value = true
    sfx.play('czDeny')
    setTimeout(() => (confirmAllIn.value = false), 3000)
    return
  }
  play('allin')
}

function quit() {
  leaving.value = false
  menuOpen.value = false
  casino.pokerRun(x => quitTable(x))
  emit('result', {
    bet: s.value!.buyIn,
    payout: s.value!.stacks[0],
  })
}

function again() {
  casino.pokerLeave()
  table.value = drawOpponents(4)
  talk.clear()
}

onMounted(() => {
  if (casino.poker && !casino.pokerPaid && !casino.poker.between)
    drive()
})

const rows = computed(() => (s.value?.result?.showdown ?? []).slice().sort((a, b) => b.won - a.won))
const quickRaises = computed(() => {
  const l = legal.value
  if (!l || !s.value)
    return []
  const bigBlind = blinds.value.big
  const mk = (label: string, to: number) => ({
    label,
    to: Math.max(l.minRaiseTo, Math.min(l.maxTo, to)),
  })
  return [
    mk('×2', s.value.currentBet * 2 || bigBlind * 2),
    mk('×3', s.value.currentBet * 3 || bigBlind * 3),
    mk(t('components.casino.Poker.potRaise'), s.value.currentBet + pot.value),
  ]
})
</script>

<template>
  <div class="poker mx-auto max-w-2xl w-full flex flex-col gap-2 lg:max-w-3xl">
    <div v-if="!s" class="felt setup flex flex-col gap-3 rounded-2xl p-3 text-white">
      <p class="text-sm leading-snug [@media(max-height:700px)]:hidden">
        {{ t('components.casino.Poker.pitch') }}
      </p>
      <div class="flex items-start gap-1">
        <CasinoSeat :name="t('components.casino.Poker.you')" :tag="t('components.casino.Poker.youTag')" />
        <CasinoSeat v-for="id in table" :id="id" :key="id" :name="opponentById(id).character.name" :tag="t(`components.casino.Tarot.style.${opponentById(id).style}`)" />
      </div>
      <div class="flex items-center gap-2">
        <button type="button" class="ghost-btn flex-1 px-2" @click="table = drawOpponents(4); sfx.play('czPick')">
          <span class="i-mdi:dice-multiple h-5 w-5" aria-hidden="true" />
          {{ t('components.casino.Tarot.reroll') }}
        </button>
        <button type="button" class="link-btn shrink-0 px-2" @click="rules = true">
          {{ t('components.casino.Poker.rulesLink') }}
        </button>
      </div>
      <div>
        <p class="mb-1 text-xs font-semibold tracking-wide uppercase">
          {{ t('components.casino.Poker.buyIn') }}
        </p>
        <div class="grid grid-cols-4 gap-2">
          <button
            v-for="v in POKER_BUY_INS"
            :key="v"
            type="button"
            class="stake-btn"
            :class="{ on: buyIn === v }"
            :aria-pressed="buyIn === v"
            @click="buyIn = v; sfx.play('bjChip')"
          >
            {{ v }}
          </button>
        </div>
        <CasinoStakeField v-model="buyIn" :max="casino.chips" input-id="poker-buyin" class="mt-2" />
        <p v-if="tooSmall" class="mt-1.5 text-xs text-amber-200 font-semibold" role="alert">
          {{ t('components.casino.StakeField.tooSmall', { n: minBuyIn }) }}
        </p>
        <p v-else-if="casino.pokerFreeWin" class="mt-1.5 text-xs text-amber-200 font-bold">
          {{ t('components.casino.Poker.quest.free') }}
        </p>
        <p v-else-if="casino.pokerQuest" class="mt-1.5 text-xs text-amber-200 font-semibold">
          {{ t('components.casino.Poker.quest.pending', { n: casino.pokerLosses }) }}
        </p>
        <p v-else class="mt-1.5 text-xs text-emerald-100">
          {{ t('components.casino.Poker.buyInInfo', { small: exact(blindsFor(buyIn).small), big: exact(blindsFor(buyIn).big) }) }}
        </p>
      </div>
      <UiButton v-if="canStart || tooSmall" variant="plain" size="lg" class="w-full" :disabled="tooSmall" @click="sitDown">
        {{ t('components.casino.Poker.sit', { n: exact(Math.max(buyIn, minBuyIn)) }) }}
      </UiButton>
      <UiButton v-else variant="plain" size="lg" class="w-full" @click="emit('goCounter')">
        {{ t('components.casino.Poker.noChips', { n: exact(buyIn) }) }}
      </UiButton>
    </div>

    <div v-else class="felt table-live flex flex-col gap-2 rounded-2xl p-2 text-white" :class="{ ended: s.between || over }">
      <div class="flex items-center justify-between gap-2 text-xs">
        <span v-if="s.golden && !s.between" class="text-amber-200 font-bold">{{ t('components.casino.Poker.quest.golden') }}</span>
        <span v-else class="font-semibold">{{ t('components.casino.Poker.handNo', { n: s.handNo, small: short(blinds.small), big: short(blinds.big) }) }}</span>
        <span class="flex gap-1">
          <button type="button" class="mini-btn" :aria-label="t('components.casino.Poker.history')" @click="logOpen = true">
            <span class="i-mdi:message-text-outline h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" class="mini-btn" :aria-label="t('components.casino.Poker.rulesLink')" @click="rules = true">
            <span class="i-mdi:book-open-variant h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" class="mini-btn" :aria-label="t('components.casino.Poker.menu')" @click="menuOpen = true">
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
          :sub="short(s.stacks[p])"
          :active="s.turn === p && !s.between && !s.over"
          :dim="!s.inHand[p] || s.folded[p]"
          :dealer="s.dealer === p"
          :winner="winners.includes(p)"
          :win="winners.includes(p) && s.result && s.result.net[p] > 0 ? `+${short(s.result.net[p])}` : undefined"
          :thinking="thinking?.seat === p"
        />
      </div>

      <!-- Le conseil se pose sur la bulle : rien ne bouge quand on le demande. -->
      <div class="relative">
        <CasinoSpeech :talk="talk.current.value" @skip="talk.skip()" />
        <button v-if="advice" type="button" class="advice" @click="toggleAdvice">
          <span role="status">{{ advice.text }}</span>
        </button>
      </div>

      <div class="board">
        <div class="flex justify-center gap-1">
          <template v-for="(c, i) in boardSlots" :key="i">
            <CasinoFaceCard v-if="c !== undefined" :card="c" class="board-card drop-in" />
            <span v-else class="slot-empty" />
          </template>
        </div>
        <p class="pot" :class="{ 'pot-fly': potFly && winners.length }">
          {{ t('components.casino.Poker.pot', { n: short(pot) }) }}
        </p>
      </div>

      <!-- Mes cartes -->
      <div v-if="s.hole[0]?.length && !over" class="mine flex items-center justify-center gap-3" :class="{ 'mine-win': winners.includes(0) }">
        <div class="flex gap-1.5" :class="{ 'opacity-50': s.folded[0] }">
          <CasinoFaceCard v-for="c in s.hole[0]" :key="c" :card="c" class="my-card" :glow="winners.includes(0)" />
        </div>
        <div class="min-w-0">
          <p class="text-xs text-emerald-100">
            {{ t('components.casino.Poker.you') }} · {{ short(s.stacks[0]) }}
            <b v-if="winners.includes(0) && s.result" class="text-amber-200">+{{ short(s.result.net[0]) }}</b>
          </p>
          <p class="text-sm text-amber-100 font-semibold">
            {{ s.folded[0] ? t('components.casino.Poker.folded') : handName }}
          </p>
        </div>
        <button v-if="myTurn" type="button" class="tip-btn" :class="{ on: adviceOn }" :aria-pressed="adviceOn" :aria-label="t('components.casino.Poker.adviceBtn')" @click="toggleAdvice">
          <span class="i-mdi:lightbulb-on-outline h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <!-- Actions -->
      <div v-if="myTurn && legal && !raising" class="grid grid-cols-3 mt-auto gap-1.5">
        <button v-if="legal.canCheck" type="button" class="act-btn" :class="{ advised: advice?.kind === 'check' }" @click="play('check')">
          {{ t('components.casino.Poker.check') }}
        </button>
        <button v-else type="button" class="act-btn" :class="{ advised: advice?.kind === 'call' }" @click="play('call')">
          {{ t('components.casino.Poker.call', { n: short(legal.call) }) }}
        </button>
        <button type="button" class="act-btn" :class="{ advised: advice?.kind === 'raise' }" :disabled="!legal.minRaiseTo" @click="openRaise">
          {{ t('components.casino.Poker.raise') }}
        </button>
        <button type="button" class="act-btn allin" :class="{ advised: advice?.kind === 'allin' }" @click="tapAllIn">
          <span class="leading-tight">{{ confirmAllIn ? t('components.casino.Poker.allInConfirm', { n: short(legal.maxTo - s.bets[0]) }) : t('components.casino.Poker.allIn') }}</span>
        </button>
        <button v-if="!legal.canCheck" type="button" class="act-btn fold col-span-3" :class="{ advised: advice?.kind === 'fold' }" :disabled="s.golden" @click="play('fold')">
          {{ s.golden ? t('components.casino.Poker.quest.noFold') : t('components.casino.Poker.fold') }}
        </button>
      </div>
      <component
        :is="phone ? UiModal : 'div'"
        v-else-if="myTurn && legal && raising"
        v-bind="phone ? { modelValue: true, title: t('components.casino.Poker.raise'), size: 'sm' } : { class: 'mt-auto flex flex-col gap-2 rounded-xl bg-emerald-950/40 p-2' }"
        @update:model-value="raising = false"
      >
        <div class="flex flex-col gap-2">
          <UiQuantityPicker v-model="raiseTo" :min="legal.minRaiseTo" :max="legal.maxTo" input-id="poker-raise" />
          <div class="grid grid-cols-3 gap-1.5">
            <button v-for="q in quickRaises" :key="q.label" type="button" class="quick-btn" @click="raiseTo = q.to">
              {{ q.label }}
            </button>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <UiButton variant="tonal" size="lg" @click="raising = false">
              {{ t('components.casino.Poker.back') }}
            </UiButton>
            <UiButton variant="plain" size="lg" @click="play(raiseTo >= legal.maxTo ? 'allin' : 'raise', raiseTo)">
              {{ t('components.casino.Poker.raiseTo', { n: short(raiseTo) }) }}
            </UiButton>
          </div>
        </div>
      </component>
      <CasinoThinking
        v-else-if="thinking && !s.between && !over"
        :key="thinking.turn"
        class="mt-auto"
        :who="seatName(thinking.seat)"
        :ms="thinking.ms"
        @skip="talk.skip()"
      />

      <!-- Fin de main -->
      <div v-if="s.between && s.result && !over" class="result mt-auto flex flex-col gap-2">
        <h3 class="text-center text-base font-bold" :class="s.result.net[0] > 0 ? 'text-amber-200' : s.result.net[0] < 0 ? 'text-red-200' : ''">
          {{ s.result.net[0] > 0 ? t('components.casino.Poker.handWon', { n: short(s.result.net[0]) }) : s.result.net[0] < 0 ? t('components.casino.Poker.handLost', { n: short(-s.result.net[0]) }) : t('components.casino.Poker.handEven') }}
        </h3>
        <ul v-if="rows.length" class="flex flex-col gap-1">
          <li v-for="r in rows" :key="r.player" class="flex items-center gap-2 text-xs">
            <span class="w-24 shrink-0 truncate font-semibold">{{ seatName(r.player) }}</span>
            <span class="flex gap-0.5"><CasinoFaceCard v-for="c in s.hole[r.player]" :key="c" :card="c" class="row-card" :glow="r.won > 0" /></span>
            <span class="min-w-0 flex-1 truncate">{{ t(`components.casino.Poker.cat.${r.category}`) }}</span>
            <b v-if="r.won > 0" class="text-amber-200">+{{ short(r.won) }}</b>
          </li>
        </ul>
        <p v-else class="text-center text-xs">
          {{ t('components.casino.Poker.everyoneFolded', { who: seatName(s.result.winners[0]) }) }}
        </p>
        <div v-if="canCashQuest" class="grid grid-cols-2 gap-2">
          <button type="button" class="act-btn" @click="nextHand">
            {{ t('components.casino.Poker.nextHand') }}
          </button>
          <UiButton variant="plain" size="lg" @click="quit">
            {{ t('components.casino.Poker.quest.cash') }}
          </UiButton>
        </div>
        <UiButton v-else variant="plain" size="lg" class="w-full" @click="nextHand">
          {{ t('components.casino.Poker.nextHand') }}
        </UiButton>
      </div>

      <!-- Fin de partie -->
      <div v-if="over" class="result mt-auto flex flex-col gap-2">
        <h3 class="text-center text-lg font-bold">
          {{ t(`components.casino.Poker.over.${over}`) }}
        </h3>
        <p class="text-center text-sm">
          {{ t('components.casino.Poker.overBack', { n: short(s.stacks[0]), buyIn: short(s.buyIn) }) }}
        </p>
        <div class="grid grid-cols-2 gap-2">
          <UiButton variant="tonal" size="lg" @click="casino.pokerLeave()">
            {{ t('components.casino.Poker.leaveTable') }}
          </UiButton>
          <UiButton v-if="casino.chips >= s.buyIn" variant="plain" size="lg" @click="again">
            {{ t('components.casino.Poker.again') }}
          </UiButton>
          <UiButton v-else variant="plain" size="lg" @click="emit('goCounter')">
            {{ t('components.casino.Poker.noChipsShort') }}
          </UiButton>
        </div>
      </div>
    </div>

    <UiModal v-model="rules" :title="t('components.casino.Poker.rulesTitle')" size="md">
      <ul class="list-disc pl-5 text-sm leading-relaxed">
        <li v-for="n in 8" :key="n">
          {{ t(`components.casino.Poker.rule${n}`) }}
        </li>
      </ul>
    </UiModal>

    <UiModal v-model="menuOpen" :title="t('components.casino.Poker.menu')" size="sm">
      <div class="flex flex-col gap-2">
        <UiButton variant="tonal" size="lg" @click="menuOpen = false; rules = true">
          {{ t('components.casino.Poker.rulesLink') }}
        </UiButton>
        <UiButton v-if="!over" variant="plain" tone="danger" size="lg" @click="menuOpen = false; leaving = true">
          {{ t('components.casino.Poker.standUp') }}
        </UiButton>
      </div>
    </UiModal>

    <UiModal v-model="logOpen" :title="t('components.casino.Poker.history')" size="sm">
      <CasinoTableLog :log="talk.log.value" />
    </UiModal>

    <UiModal v-model="leaving" :title="t('components.casino.Poker.leaveTitle')" size="sm">
      <p class="text-sm">
        {{ t('components.casino.Poker.leaveText', { n: exact(s?.stacks[0] ?? 0) }) }}
      </p>
      <template #footer>
        <div class="grid grid-cols-2 gap-2">
          <UiButton variant="tonal" size="lg" @click="leaving = false">
            {{ t('components.casino.Poker.stay') }}
          </UiButton>
          <UiButton variant="plain" tone="danger" size="lg" @click="quit">
            {{ t('components.casino.Poker.standUpConfirm') }}
          </UiButton>
        </div>
      </template>
    </UiModal>
  </div>
</template>

<style scoped>
.felt {
  background: #0f6b45;
  border: 3px solid #0a4a30;
}
.board {
  border-radius: 0.75rem;
  background: #0b5a3a;
  padding: 0.4rem 0.25rem 0.25rem;
}
.pot {
  margin-top: 0.25rem;
  text-align: center;
  font-size: 0.8rem;
  font-weight: 800;
  color: #ffe27a;
}
.board-card {
  --fw: 2.3rem;
}
.row-card {
  --fw: 1.7rem;
}
.my-card {
  --fw: 3.6rem;
}
.slot-empty {
  display: block;
  width: 2.3rem;
  height: 3.22rem;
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
.act-btn {
  display: flex;
  min-height: 2.9rem;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0 0.25rem;
  text-align: center;
  border: 2px solid #d4a017;
  border-radius: 0.75rem;
  background: #0b4a31;
  color: #fff;
  font-weight: 800;
  transition:
    background 0.12s,
    transform 0.12s;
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
.act-btn.fold {
  border-color: #ffffff44;
  color: #ffd1d1;
}
.act-btn.allin {
  border-color: #ff5a5a;
  background: #5a1d1d;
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
.tip-btn {
  display: flex;
  height: 2.5rem;
  width: 2.5rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 1px solid #ffe27a99;
  border-radius: 9999px;
  color: #ffe27a;
}
.tip-btn.on {
  background: #ffe27a33;
  box-shadow: 0 0 0 3px #ffe27a66;
}
.act-btn.advised {
  border-color: #ffe27a;
  box-shadow: 0 0 0 3px #ffe27a66;
}
.advice {
  position: absolute;
  inset: 0 0 auto;
  z-index: 2;
  display: flex;
  min-height: 100%;
  align-items: center;
  text-align: left;
  border-radius: 0.75rem;
  background: #0b4a31;
  border: 1px solid #ffe27a88;
  padding: 0.4rem 0.6rem;
  font-size: 0.8rem;
  line-height: 1.3;
  color: #fff7d6;
}
.mine-win {
  animation: win-pulse 0.9s ease-in-out 2;
}
.pot-fly {
  animation: pot-fly 1s ease-in forwards;
}
@keyframes win-pulse {
  50% {
    transform: scale(1.04);
  }
}
@keyframes pot-fly {
  to {
    transform: translateY(-3.5rem) scale(1.3);
    opacity: 0.2;
  }
}
html.reduce-motion .mine-win,
html.reduce-motion .pot-fly {
  animation: none;
}
.result {
  border-top: 1px solid #ffffff33;
  padding-top: 0.5rem;
}
/* Grand écran : table de hauteur stable et cartes plus lisibles. */
@media (min-width: 1024px) and (min-height: 860px) {
  .table-live {
    min-height: 36rem;
  }
  .board-card {
    --fw: 3.4rem;
  }
  .my-card {
    --fw: 4.6rem;
  }
  .slot-empty {
    width: 3.4rem;
    height: 4.76rem;
  }
}
.quick-btn {
  min-height: 2.75rem;
  border: 2px solid #d4a017;
  border-radius: 0.5rem;
  background: #0b4a31;
  color: #fff;
  font-weight: 700;
}
/* Petits téléphones : la main entière tient à l'écran. */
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
  .mini-btn {
    min-height: 1.9rem;
  }
  .board {
    padding: 0.2rem;
  }
  .board-card {
    --fw: 2rem;
  }
  .slot-empty {
    width: 2rem;
    height: 2.8rem;
  }
  .my-card {
    --fw: 2.7rem;
  }
  .act-btn {
    min-height: 2.4rem;
  }
  /* Main finie : l'abattage prend la place de la réplique et de mes cartes (elles y figurent). */
  .ended :deep(.speech),
  .ended .mine,
  .ended .pot {
    display: none;
  }
  .row-card {
    --fw: 1.4rem;
  }
  .result {
    gap: 0.25rem;
    padding-top: 0.25rem;
  }
  .result h3 {
    font-size: 0.9rem;
  }
}
</style>
