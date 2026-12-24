import type { EtronEventDef } from '~/data/etronEvents'
import type { MarketEvent } from '~/utils/etronCoin'
import type { ActivityState, EtronSignal, FiredTrigger } from '~/utils/etronTriggers'
import { defineStore } from 'pinia'
import { ETRON_DECISIONS, etronDecision } from '~/data/etronDecisions'
import { etronEventKey } from '~/data/etronEvents'
import { notifyAchievement } from '~/stores/achievements'
import { roundPrice } from '~/utils/barRound'
import {
  averageAfter,
  costFor,
  createEvent,
  ETRC_EVENT_CHANCE,
  ETRC_EVENT_GAP_STEPS,
  ETRC_LAUNCH_PRICE,
  ETRC_MAX_ACTIVE,
  ETRC_MAX_CATCH_UP_STEPS,
  ETRC_MAX_EVENTS,
  ETRC_STEP_MS,
  nextPrice,
  pickEvent,
  proceedsFor,
} from '~/utils/etronCoin'
import {
  emptyActivity,
  ETRC_ACTION_STRENGTH,
  hourlyEvent,
  hourOfDay,
  localHourIndex,
  registerSignal,
} from '~/utils/etronTriggers'

/** A price point: time (epoch ms) and price. */
export type EtronPoint = readonly [at: number, price: number]

/** A mail or message of the market, and what the player answered. */
export interface DecisionEntry {
  readonly id: string
  /** When it arrived (epoch ms). */
  readonly at: number
  /** Index of the choice made, once answered. */
  choice?: number
  /** Index of the outcome that happened. */
  outcome?: number
}

/** Chart resolutions: one point per minute, five minutes and hour. */
const MINUTE_MS = 60_000
const RESOLUTIONS = [
  { bucket: MINUTE_MS, size: 120 },
  { bucket: 5 * MINUTE_MS, size: 576 },
  { bucket: 60 * MINUTE_MS, size: 744 },
] as const

/** Days of history made up on the first visit. */
const SEED_DAYS = 31
const DAY_MS = 24 * 60 * 60 * 1000
/** Chance per step that a mail or message arrives (one per 45 minutes). */
const DECISION_CHANCE = 1 / 270
/** Unanswered mails and messages at most. */
const MAX_PENDING = 2
/** Recent decisions that cannot come again right away. */
const NO_REPEAT = 12
/** Decisions kept in the history. */
const MAX_DECISIONS = 60

function record(list: EtronPoint[], bucket: number, size: number, at: number, price: number) {
  const last = list.at(-1)
  if (last && Math.floor(last[0] / bucket) === Math.floor(at / bucket)) {
    list[list.length - 1] = [at, price]
    return
  }
  list.push([at, price])
  if (list.length > size)
    list.splice(0, list.length - size)
}

/**
 * The Étron Coin market of the cybercafé: a price that moves every ten
 * seconds, even while the player is away, the news that push it, the shares
 * held, and the mails and messages that offer a choice.
 */
export const useEtronStore = defineStore('etron', () => {
  const game = useGameStore()
  const wildLevel = useWildLevelStore()
  const legacy = usePcGamesStore()

  const price = ref(ETRC_LAUNCH_PRICE)
  /** Time of the last price move, 0 before the first visit. */
  const at = ref(0)
  const events = ref<MarketEvent[]>([])
  /** Steps since the last event. */
  const quiet = ref(ETRC_EVENT_GAP_STEPS)
  const minutes = ref<EtronPoint[]>([])
  const fiveMinutes = ref<EtronPoint[]>([])
  const hours = ref<EtronPoint[]>([])
  /** Shares held by the player, and the average price paid for them. */
  const shares = ref(0)
  const average = ref(0)
  const decisions = ref<DecisionEntry[]>([])
  /** Choices already tried: their market impact is shown from then on. */
  const knownChoices = ref<string[]>([])
  /** What the player did lately, for the triggers. */
  const activity = ref<ActivityState>(emptyActivity())

  /** Move the market up to now: every step missed while away is played. */
  function sync(now = Date.now(), random: () => number = Math.random) {
    if (legacy.etronInvested > 0) {
      // The old tokens are refunded: the market changed, so did the rules.
      game.addShlagidolar(legacy.etronInvested, { source: 'bourse' })
      legacy.etronInvested = 0
    }
    const seed = !at.value
    if (seed)
      at.value = now - SEED_DAYS * DAY_MS
    const max = seed
      ? Math.ceil(SEED_DAYS * DAY_MS / ETRC_STEP_MS)
      : ETRC_MAX_CATCH_UP_STEPS
    const steps = Math.min(max, Math.floor((now - at.value) / ETRC_STEP_MS))
    if (steps <= 0)
      return
    const start = Math.max(at.value, now - steps * ETRC_STEP_MS)
    const list = events.value.map(e => ({ ...e }))
    const lists = [
      minutes.value.slice(),
      fiveMinutes.value.slice(),
      hours.value.slice(),
    ]
    // Events still to close: kept apart so a month of steps stays fast.
    let open = list.filter(e => e.to === undefined)
    const arrived: DecisionEntry[] = []
    let pending = decisions.value.filter(d => d.choice === undefined).length
    let current = price.value
    let gap = quiet.value
    const offset = new Date(start).getTimezoneOffset()
    let hourIndex = localHourIndex(start, offset)
    for (let i = 1; i <= steps; i++) {
      const time = start + i * ETRC_STEP_MS
      const hour = localHourIndex(time, offset)
      if (hour !== hourIndex) {
        hourIndex = hour
        // An hour on the dot: the same news every day, in the same direction.
        const slot = hourlyEvent(hourOfDay(hour))
        if (slot) {
          const event = createEvent({
            key: `data.etronTriggers.hours.${slot[1]}`,
            sign: slot[2],
            tier: slot[3],
            source: 'hour',
            cause: 'components.pc.etron.Events.hourCause',
            params: { hour: slot[0] },
          }, time, random)
          list.push(event)
          open.push(event)
        }
      }
      const active = open.reduce((n, e) => n + (e.end > time
        ? 1
        : 0), 0)
      gap++
      if (gap >= ETRC_EVENT_GAP_STEPS && active < ETRC_MAX_ACTIVE && random() < ETRC_EVENT_CHANCE) {
        const def = pickEvent(current, random, list.slice(-8).map(e => e.key.split('.').pop()!))
        const event = createEvent({
          ...def,
          key: etronEventKey(def.id),
        }, time, random)
        list.push(event)
        open.push(event)
        gap = 0
      }
      for (const e of open) {
        if (time >= e.start && e.from === undefined)
          e.from = current
      }
      current = nextPrice(current, time, open, random)
      let closed = false
      for (const e of open) {
        if (time >= e.end) {
          e.to = current
          closed = true
        }
      }
      if (closed)
        open = open.filter(e => e.to === undefined)
      if (!seed && pending < MAX_PENDING && random() < DECISION_CHANCE) {
        const recent = [
          ...decisions.value,
          ...arrived,
        ].slice(-NO_REPEAT).map(d => d.id)
        const pool = ETRON_DECISIONS.filter(d => !recent.includes(d.id))
        const pick = pool[Math.floor(random() * pool.length)]
        if (pick) {
          arrived.push({ id: pick.id, at: time })
          pending++
        }
      }
      RESOLUTIONS.forEach((r, k) => record(lists[k]!, r.bucket, r.size, time, current))
    }
    price.value = current
    at.value = start + steps * ETRC_STEP_MS
    quiet.value = gap
    events.value = list.slice(-ETRC_MAX_EVENTS)
    minutes.value = lists[0]!
    fiveMinutes.value = lists[1]!
    hours.value = lists[2]!
    if (arrived.length) {
      decisions.value = [
        ...decisions.value,
        ...arrived,
      ].slice(-MAX_DECISIONS)
    }
  }

  /** Value of the shares held at the market price, before the fee. */
  const value = computed(() => shares.value * price.value)
  /** Gain of the shares held against their average price. */
  const gain = computed(() => (price.value - average.value) * shares.value)
  /** What selling everything now brings, after the fee. */
  const netValue = computed(() => proceedsFor(shares.value, price.value))

  /** Buy shares at the market price. */
  function buy(count: number): boolean {
    if (count < 1)
      return false
    sync()
    const cost = costFor(count, price.value)
    if (cost > game.shlagidolar)
      return false
    game.addShlagidolar(-cost, { source: 'bourse' })
    average.value = averageAfter(shares.value, average.value, count, price.value)
    shares.value += count
    useStatsStore().recordInvest(cost)
    return true
  }

  /** Shares bought elsewhere (Émmosüce): already paid `paid` Shlagidollars in total, which sets their average price. */
  function grantShares(count: number, paid: number) {
    if (count < 1)
      return
    sync()
    average.value = averageAfter(shares.value, average.value, count, paid / count)
    shares.value += count
    useStatsStore().recordInvest(paid)
  }

  /** Shares offered (loot boxes): counted at today's price, nothing invested. */
  function giftShares(count: number) {
    if (count < 1)
      return
    sync()
    average.value = averageAfter(shares.value, average.value, count, price.value)
    shares.value += count
  }

  /** Sell shares. @returns Shlagidolars received. */
  function sell(count: number): number {
    const sold = Math.min(count, shares.value)
    if (sold < 1)
      return 0
    sync()
    const proceeds = proceedsFor(sold, price.value)
    const paid = average.value * sold
    if (proceeds !== paid) {
      notifyAchievement({
        type: 'tally',
        key: proceeds > paid
          ? 'etrcwin'
          : 'etrcloss',
      })
    }
    useStatsStore().recordSale(proceeds, paid)
    shares.value -= sold
    if (!shares.value)
      average.value = 0
    game.addShlagidolar(proceeds, { source: 'bourse' })
    return proceeds
  }

  /** Start an event now, from a choice of the player. */
  function inject(def: Pick<EtronEventDef, 'sign' | 'tier'> & { key: string }, now = Date.now()) {
    sync(now)
    events.value = [
      ...events.value,
      createEvent(def, now),
    ].slice(-ETRC_MAX_EVENTS)
  }

  /**
   * The market hears about an action of the player. When a trigger fires,
   * an event starts now, a little weaker than a news of the same strength.
   *
   * @returns The event started, if any.
   */
  function notify(signal: EtronSignal, now = Date.now()): MarketEvent | undefined {
    const fired: FiredTrigger | null = registerSignal(activity.value, signal, now)
    if (!fired)
      return undefined
    sync(now)
    const { def } = fired
    const params: Record<string, string | number> = { n: fired.count }
    if (fired.species)
      params.name = fired.species
    const event = createEvent({
      key: `data.etronTriggers.${def.id}.news`,
      sign: def.sign,
      tier: def.tier,
      source: 'action',
      cause: `data.etronTriggers.${def.id}.cause`,
      params,
    }, now)
    const strength = ETRC_ACTION_STRENGTH
    events.value = [
      ...events.value,
      {
        ...event,
        total: Math.log(1 + (Math.expm1(event.total)) * strength),
      },
    ].slice(-ETRC_MAX_EVENTS)
    return events.value.at(-1)
  }

  /** What an answer did, to show it. */
  interface Answer {
    readonly outcome: number
    /** Shlagidolars won (positive) or lost (negative). */
    readonly money: number
    readonly shares: number
  }

  /** Answer a mail or message: draws the outcome and applies it. */
  function answer(id: string, choice: number): Answer | undefined {
    const entry = decisions.value.find(d => d.id === id && d.choice === undefined)
    const def = etronDecision(id)
    const option = def?.choices[choice]
    if (!entry || !option)
      return undefined
    let roll = Math.random() * option.outcomes.reduce((sum, o) => sum + o.weight, 0)
    let index = option.outcomes.findIndex(o => (roll -= o.weight) < 0)
    if (index < 0)
      index = option.outcomes.length - 1
    const outcome = option.outcomes[index]!
    let money = 0
    if (outcome.rounds) {
      const wanted = outcome.rounds * roundPrice(wildLevel.highestWildLevel)
      money = wanted > 0
        ? wanted
        : -Math.min(-wanted, Math.floor(game.shlagidolar))
      game.addShlagidolar(money, { source: 'bourse' })
    }
    if (outcome.shares) {
      sync()
      average.value = averageAfter(shares.value, average.value, outcome.shares, price.value)
      shares.value += outcome.shares
    }
    if (outcome.event)
      inject({ ...outcome.event, key: outcome.result })
    entry.choice = choice
    entry.outcome = index
    if (!knownChoices.value.includes(option.label))
      knownChoices.value.push(option.label)
    return { outcome: index, money, shares: outcome.shares ?? 0 }
  }

  const pendingMail = computed(() => decisions.value.filter(d => d.choice === undefined && etronDecision(d.id)?.channel === 'mail'))
  const pendingMessages = computed(() => decisions.value.filter(d => d.choice === undefined && etronDecision(d.id)?.channel === 'message'))

  function reset() {
    price.value = ETRC_LAUNCH_PRICE
    at.value = 0
    events.value = []
    quiet.value = ETRC_EVENT_GAP_STEPS
    minutes.value = []
    fiveMinutes.value = []
    hours.value = []
    shares.value = 0
    average.value = 0
    decisions.value = []
    knownChoices.value = []
    activity.value = emptyActivity()
  }

  return {
    price,
    at,
    events,
    minutes,
    fiveMinutes,
    hours,
    shares,
    average,
    decisions,
    knownChoices,
    activity,
    quiet,
    value,
    gain,
    netValue,
    pendingMail,
    pendingMessages,
    sync,
    buy,
    grantShares,
    giftShares,
    sell,
    inject,
    notify,
    answer,
    reset,
  }
}, {
  persist: {
    pick: [
      'price',
      'at',
      'events',
      'quiet',
      'minutes',
      'fiveMinutes',
      'hours',
      'shares',
      'average',
      'decisions',
      'knownChoices',
      'activity',
    ],
  },
})
