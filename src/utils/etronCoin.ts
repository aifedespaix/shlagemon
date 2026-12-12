import type { EtronEventDef, EtronTier } from '~/data/etronEvents'
import { ETRON_EVENTS } from '~/data/etronEvents'

/**
 * Market of the Étron Coin (ÉTRC), Étron Muscle's crypto, in the cybercafé.
 *
 * The price is a neutral random walk that is pulled back softly towards its
 * launch price, plus the push of the market events. An event is announced,
 * starts a little later and spreads its effect over a known time: its
 * direction is certain, its exact size is not. A careful player reads the
 * news and bets on it. The only cost is a fee on sales.
 */

/** Time between two price moves, in milliseconds. */
export const ETRC_STEP_MS = 10_000
/** Longest time away the market catches up on (one day). */
export const ETRC_MAX_CATCH_UP_STEPS = (24 * 60 * 60 * 1000) / ETRC_STEP_MS
/** Fee taken on every sale. */
export const ETRC_FEE = 0.03
/** Price the market comes back to, in Shlagidolars per share. */
export const ETRC_LAUNCH_PRICE = 100
/** Bounds the price never leaves. */
export const ETRC_MIN_PRICE = 40
export const ETRC_MAX_PRICE = 250

const MINUTE = 60_000
/** Effect, duration and delay of each event strength. */
export const ETRC_TIERS: Readonly<Record<EtronTier, { effect: number, minutes: number, delay: number }>> = {
  1: { effect: 0.04, minutes: 3, delay: 1 },
  2: { effect: 0.1, minutes: 8, delay: 2 },
  3: { effect: 0.22, minutes: 15, delay: 3 },
}

/** Events active at once, at most. */
export const ETRC_MAX_ACTIVE = 3
/** Chance per step that the news brings an event (one per ten minutes). */
export const ETRC_EVENT_CHANCE = 1 / 60
/** Steps between two events, at least. */
export const ETRC_EVENT_GAP_STEPS = 24
/** Events kept in the list. */
export const ETRC_MAX_EVENTS = 40

/** Spread of the log-price per step (about 0.5 % per minute). */
const VOLATILITY = 0.002
/** Share of the gap to the launch price closed per step. */
const REVERSION = 0.0005

/** A market event, announced, running or over. */
export interface MarketEvent {
  /** i18n key of the text. */
  readonly key: string
  readonly sign: 1 | -1
  readonly tier: EtronTier
  /** When the news came out (epoch ms). */
  readonly at: number
  /** When the effect starts and ends (epoch ms). */
  readonly start: number
  readonly end: number
  /** Log-price change spread over the effect. */
  readonly total: number
  /** Prices when the effect started and ended, known once they are past. */
  from?: number
  to?: number
  /** What brought the news: the usual wire, the hour on the dot, or the player. */
  source?: EventSource
  /** i18n key explaining why it moved (hours and actions). */
  cause?: string
  /** Values of the texts, an i18n key being translated first. */
  params?: Readonly<Record<string, string | number>>
}

export type EventSource = 'news' | 'hour' | 'action'

export type EventPhase = 'announced' | 'running' | 'done'

export function eventPhase(event: MarketEvent, now: number): EventPhase {
  if (now < event.start)
    return 'announced'
  return now < event.end
    ? 'running'
    : 'done'
}

/** The size the event aims at, as a share of the price. */
export function eventTarget(event: MarketEvent): number {
  return Math.expm1(event.total)
}

/** What an event did, as a share of the price, once it is over. */
export function eventResult(event: MarketEvent): number | undefined {
  return event.from && event.to
    ? event.to / event.from - 1
    : undefined
}

/** A normal draw from two uniform draws (Box-Muller). */
function gaussian(random: () => number): number {
  const u = Math.max(random(), 1e-12)
  const v = random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/** A new event, announced at a time. */
export function createEvent(
  def: Pick<EtronEventDef, 'sign' | 'tier'> & { key: string } & Partial<Pick<MarketEvent, 'source' | 'cause' | 'params'>>,
  at: number,
  random: () => number = Math.random,
): MarketEvent {
  const tier = ETRC_TIERS[def.tier]
  const start = at + tier.delay * MINUTE
  const size = tier.effect * (0.85 + random() * 0.3)
  return {
    key: def.key,
    sign: def.sign,
    tier: def.tier,
    at,
    start,
    end: start + tier.minutes * MINUTE,
    total: Math.log(1 + def.sign * size),
    ...(def.source && { source: def.source }),
    ...(def.cause && { cause: def.cause }),
    ...(def.params && { params: def.params }),
  }
}

/**
 * Picks the next news. Far above the launch price bad news is likelier, far
 * below it good news is, so the price keeps wandering around its mean.
 */
export function pickEvent(
  price: number,
  random: () => number = Math.random,
  /** Ids of recent events, which do not come back right away. */
  recent: readonly string[] = [],
): EtronEventDef {
  const deviation = Math.log(price / ETRC_LAUNCH_PRICE)
  const up = Math.min(0.9, Math.max(0.1, 0.5 - 1.8 * deviation))
  const sign = random() < up
    ? 1
    : -1
  const r = random()
  const tier: EtronTier = r < 0.65
    ? 1
    : r < 0.93
      ? 2
      : 3
  const pool = ETRON_EVENTS.filter(e => e.sign === sign && e.tier === tier)
  const fresh = pool.filter(e => !recent.includes(e.id))
  const from = fresh.length ? fresh : pool
  return from[Math.floor(random() * from.length)] ?? pool[0]!
}

/**
 * Next price of the coin.
 *
 * @param price - Current price.
 * @param at - Time of the step (epoch ms).
 * @param events - Events that may be running.
 * @param random - Source of randomness in [0, 1), for tests.
 */
export function nextPrice(
  price: number,
  at: number,
  events: readonly MarketEvent[],
  random: () => number = Math.random,
): number {
  let log = Math.log(price)
  for (const event of events) {
    if (at >= event.start && at < event.end)
      log += event.total / ((event.end - event.start) / ETRC_STEP_MS)
  }
  log += VOLATILITY * gaussian(random) - REVERSION * (log - Math.log(ETRC_LAUNCH_PRICE))
  const next = Math.min(ETRC_MAX_PRICE, Math.max(ETRC_MIN_PRICE, Math.exp(log)))
  return Math.round(next * 100) / 100
}

/** Cost of shares at a price, in Shlagidolars. */
export function costFor(shares: number, price: number): number {
  return Math.ceil(shares * price)
}

/** Most shares an amount of Shlagidolars buys. */
export function maxShares(cash: number, price: number): number {
  return Math.max(0, Math.floor(cash / price))
}

/** Largest quantity the order field accepts. */
export const ETRC_MAX_QUANTITY = 1_000_000_000_000

/**
 * Reads a quantity typed by the player: digits only, spaces and separators
 * ignored. Anything else gives 0.
 */
export function parseQuantity(text: string): number {
  const digits = text.replace(/[\s.,_']/g, '')
  if (!/^\d+$/.test(digits))
    return 0
  return Math.min(ETRC_MAX_QUANTITY, Number(digits))
}

/** Why an order cannot go through, if it cannot. */
export type OrderProblem = 'empty' | 'cash' | 'shares'

/** Checks an order against the cash and the shares held. */
export function checkOrder(side: 'buy' | 'sell', quantity: number, cash: number, held: number, price: number): OrderProblem | null {
  if (quantity < 1)
    return 'empty'
  if (side === 'buy') {
    return costFor(quantity, price) > cash
      ? 'cash'
      : null
  }
  return quantity > held
    ? 'shares'
    : null
}

/** Shlagidolars received for selling shares, after the fee. */
export function proceedsFor(shares: number, price: number): number {
  return Math.floor(shares * price * (1 - ETRC_FEE))
}

/** Average buying price after buying more shares. */
export function averageAfter(shares: number, average: number, bought: number, price: number): number {
  return shares + bought > 0
    ? (shares * average + bought * price) / (shares + bought)
    : 0
}

/** Periods of the chart: how far back it looks, and which history it reads. */
export type EtronPeriod = 'h1' | 'h10' | 'd2' | 'm1'
const HOUR_MS = 60 * MINUTE
export const ETRC_PERIODS: Readonly<Record<EtronPeriod, { span: number, source: 'minutes' | 'fiveMinutes' | 'hours' }>> = {
  h1: { span: HOUR_MS, source: 'minutes' },
  h10: { span: 10 * HOUR_MS, source: 'fiveMinutes' },
  d2: { span: 48 * HOUR_MS, source: 'fiveMinutes' },
  m1: { span: 30 * 24 * HOUR_MS, source: 'hours' },
}

/** Points of the chart for a period, ending at the current price. */
export function seriesFor(
  period: EtronPeriod,
  history: Readonly<Record<'minutes' | 'fiveMinutes' | 'hours', readonly (readonly [number, number])[]>>,
  price: number,
  now: number,
): (readonly [number, number])[] {
  const { span, source } = ETRC_PERIODS[period]
  const points = history[source].filter(p => p[0] >= now - span)
  const last = points.at(-1)
  if (!last || last[0] < now)
    points.push([now, price])
  return points
}

/**
 * Events worth a marker on the chart: the stronger the zoom out, the stronger
 * the events kept, so a month stays readable.
 */
export function markersFor(events: readonly MarketEvent[], period: EtronPeriod, now: number): MarketEvent[] {
  const { span } = ETRC_PERIODS[period]
  const minTier = period === 'h1'
    ? 1
    : period === 'h10'
      ? 2
      : 3
  return events
    .filter(e => e.at >= now - span && e.tier >= minTier)
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
    .slice(0, 10)
}
