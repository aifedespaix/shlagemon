import type { EtronTier } from '~/data/etronEvents'

/**
 * What the player does in the game moves the Étron Coin too. Each trigger
 * watches a kind of action, has a known direction and strength, a cooldown,
 * and all of them share a cap per hour, so the market cannot be farmed.
 *
 * The engine is pure: the store keeps the state and decides when an event is
 * created.
 */

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** Actions of the player that the market watches. */
export type EtronSignal
  = | { type: 'win', species: string }
    | { type: 'loss' }
    | { type: 'zone' }
    | { type: 'capture', shiny: boolean }
    | { type: 'achievement' }
    | { type: 'king' }
    | { type: 'bar' }
    | { type: 'minigame' }
    | { type: 'item' }

export type EtronSignalType = EtronSignal['type']

export interface EtronTriggerDef {
  readonly id: string
  /** 1 pushes the price up, -1 down. */
  readonly sign: 1 | -1
  readonly tier: EtronTier
  /** Kind of action it counts. */
  readonly signal: EtronSignalType
  /** Occurrences needed within the window. */
  readonly count: number
  readonly window: number
  /** Time before it can fire again (per species for `species` triggers). */
  readonly cooldown: number
  /** Counts each species apart, and names the species in the news. */
  readonly species?: boolean
  /** Only the shiny captures count. */
  readonly shiny?: boolean
}

/**
 * The catalogue. Bullish ones reward a lively game, bearish ones punish
 * excess and chaos, so there is always something to read in the chart.
 */
export const ETRON_TRIGGERS: readonly EtronTriggerDef[] = [
  // Pénurie : tuer toujours la même espèce la raréfie, donc elle se vend cher.
  {
    id: 'scarcity',
    sign: 1,
    tier: 1,
    signal: 'win',
    species: true,
    count: 30,
    window: 30 * MINUTE,
    cooldown: HOUR,
  },
  {
    id: 'tenKills',
    sign: 1,
    tier: 1,
    signal: 'win',
    count: 10,
    window: 3 * MINUTE,
    cooldown: 45 * MINUTE,
  },
  {
    id: 'massacre',
    sign: -1,
    tier: 2,
    signal: 'win',
    count: 250,
    window: HOUR,
    cooldown: 3 * HOUR,
  },
  {
    id: 'tourism',
    sign: 1,
    tier: 1,
    signal: 'zone',
    count: 6,
    window: 2 * MINUTE,
    cooldown: 45 * MINUTE,
  },
  {
    id: 'jetLag',
    sign: -1,
    tier: 1,
    signal: 'zone',
    count: 20,
    window: 10 * MINUTE,
    cooldown: HOUR,
  },
  {
    id: 'collectors',
    sign: 1,
    tier: 1,
    signal: 'capture',
    count: 3,
    window: 10 * MINUTE,
    cooldown: 45 * MINUTE,
  },
  {
    id: 'shiny',
    sign: 1,
    tier: 2,
    signal: 'capture',
    shiny: true,
    count: 1,
    window: MINUTE,
    cooldown: 2 * HOUR,
  },
  {
    id: 'losses',
    sign: -1,
    tier: 1,
    signal: 'loss',
    count: 3,
    window: 10 * MINUTE,
    cooldown: HOUR,
  },
  {
    id: 'achievement',
    sign: 1,
    tier: 1,
    signal: 'achievement',
    count: 1,
    window: MINUTE,
    cooldown: 30 * MINUTE,
  },
  {
    id: 'king',
    sign: 1,
    tier: 2,
    signal: 'king',
    count: 1,
    window: MINUTE,
    cooldown: 2 * HOUR,
  },
  {
    id: 'round',
    sign: -1,
    tier: 1,
    signal: 'bar',
    count: 2,
    window: 15 * MINUTE,
    cooldown: 45 * MINUTE,
  },
  {
    id: 'jackpot',
    sign: 1,
    tier: 1,
    signal: 'minigame',
    count: 1,
    window: MINUTE,
    cooldown: HOUR,
  },
  {
    id: 'potions',
    sign: -1,
    tier: 1,
    signal: 'item',
    count: 25,
    window: 10 * MINUTE,
    cooldown: HOUR,
  },
]

/** Events the player's actions can start per hour, at most, and bullish ones. */
export const ETRC_ACTION_MAX_PER_HOUR = 3
export const ETRC_ACTION_MAX_BULLISH_PER_HOUR = 2
/** Actions' events count for a share of a news event of the same tier. */
export const ETRC_ACTION_STRENGTH = 0.75
/** Oldest stamp kept per counter, whatever the window. */
const KEEP = 6 * HOUR
/** Most stamps kept per counter. */
const MAX_STAMPS = 400

/** What the market remembers of the player's actions (persisted). */
export interface ActivityState {
  /** Times of the recent actions, per counter. */
  stamps: Record<string, number[]>
  /** Until when each trigger sleeps. */
  sleeps: Record<string, number>
  /** When the player's events started, for the hourly cap. */
  fired: { at: number, sign: 1 | -1 }[]
}

export function emptyActivity(): ActivityState {
  return { stamps: {}, sleeps: {}, fired: [] }
}

/** A trigger that fired, with what the texts need. */
export interface FiredTrigger {
  readonly def: EtronTriggerDef
  /** Species id of a scarcity. */
  readonly species?: string
  /** Occurrences counted. */
  readonly count: number
}

function counterKey(def: EtronTriggerDef, signal: EtronSignal): string {
  return def.species && signal.type === 'win'
    ? `${def.id}:${signal.species}`
    : def.id
}

function matches(def: EtronTriggerDef, signal: EtronSignal): boolean {
  if (def.signal !== signal.type)
    return false
  if (def.shiny)
    return signal.type === 'capture' && signal.shiny
  return true
}

/** Whether the hourly cap lets an event of this direction start. */
export function capAllows(state: ActivityState, sign: 1 | -1, now: number): boolean {
  const recent = state.fired.filter(f => f.at > now - HOUR)
  if (recent.length >= ETRC_ACTION_MAX_PER_HOUR)
    return false
  return sign < 0 || recent.filter(f => f.sign > 0).length < ETRC_ACTION_MAX_BULLISH_PER_HOUR
}

/**
 * Registers an action and returns the triggers it fires. At most one trigger
 * fires per action. The state is changed in place.
 */
export function registerSignal(state: ActivityState, signal: EtronSignal, now: number): FiredTrigger | null {
  state.fired = state.fired.filter(f => f.at > now - HOUR)
  let fired: FiredTrigger | null = null
  for (const def of ETRON_TRIGGERS) {
    if (!matches(def, signal))
      continue
    const key = counterKey(def, signal)
    const stamps = (state.stamps[key] ??= []).filter(t => t > now - KEEP)
    stamps.push(now)
    if (stamps.length > MAX_STAMPS)
      stamps.splice(0, stamps.length - MAX_STAMPS)
    state.stamps[key] = stamps
    if (fired)
      continue
    const inWindow = stamps.filter(t => t > now - def.window).length
    if (inWindow < def.count || (state.sleeps[key] ?? 0) > now || !capAllows(state, def.sign, now))
      continue
    state.sleeps[key] = now + def.cooldown
    state.fired.push({ at: now, sign: def.sign })
    // The counter starts again after a trigger.
    state.stamps[key] = []
    fired = {
      def,
      count: inWindow,
      ...(signal.type === 'win' && def.species && { species: signal.species }),
    }
  }
  // Forget the counters of triggers that are long gone.
  for (const key of Object.keys(state.stamps)) {
    const list = state.stamps[key]!
    if (!list.length || list.at(-1)! < now - KEEP)
      delete state.stamps[key]
  }
  for (const key of Object.keys(state.sleeps)) {
    if (state.sleeps[key]! <= now)
      delete state.sleeps[key]
  }
  return fired
}

/** Time left before a trigger can fire again, in ms (0 when ready). */
export function sleepLeft(state: ActivityState, id: string, now: number): number {
  let left = 0
  for (const [key, until] of Object.entries(state.sleeps)) {
    if (key === id || key.startsWith(`${id}:`))
      left = Math.max(left, until - now)
  }
  return Math.max(0, left)
}

/**
 * Hours on the dot (local time) that move the market, the same every day so
 * a careful player can read them in the chart: [hour, id, sign, tier].
 */
export const ETRON_HOURS: readonly (readonly [hour: number, id: string, sign: 1 | -1, tier: EtronTier])[] = [
  [0, 'midnight', -1, 2],
  [3, 'insomnia', 1, 1],
  [8, 'opening', 1, 1],
  [12, 'lunch', -1, 1],
  [17, 'office', 1, 1],
  [18, 'happy', 1, 2],
  [20, 'news', -1, 1],
  [22, 'hangover', -1, 1],
]

/** The event of the hour that begins at a time, if there is one. */
export function hourlyEvent(hour: number): (typeof ETRON_HOURS)[number] | undefined {
  return ETRON_HOURS.find(h => h[0] === hour)
}

/**
 * Index of the local hour a time falls in, so a change of index means an
 * hour on the dot went by. `offset` is the local offset in minutes
 * (`Date#getTimezoneOffset`).
 */
export function localHourIndex(time: number, offset: number): number {
  return Math.floor((time - offset * MINUTE) / HOUR)
}

/** Local hour of the day (0–23) for an hour index. */
export function hourOfDay(index: number): number {
  return ((index % 24) + 24) % 24
}
