/**
 * Market of the Étron Coin (ÉTRC), Étron Muscle's crypto, in the cybercafé.
 *
 * The price moves every {@link ETRC_STEP_MS} as a random walk with a slight
 * downward drift, and now and then Étron Muscle posts something that pumps
 * or crashes it. Each step is independent from the past, so no strategy
 * beats the market, and the fees plus the drift make the player lose money
 * on average: the coin is a money sink that feels like a casino. When the
 * price falls too low, the coin "migrates" to a new version and the old
 * tokens are worth nothing.
 */

/** Time between two price moves, in milliseconds. */
export const ETRC_STEP_MS = 10_000
/** Longest time away the market catches up on (one day). */
export const ETRC_MAX_CATCH_UP_STEPS = (24 * 60 * 60 * 1000) / ETRC_STEP_MS
/** Price points kept for the chart (15 minutes). */
export const ETRC_HISTORY = 90
/** Fee taken on every buy and sell. */
export const ETRC_FEE = 0.03
/** Price of a new version of the coin, in Shlagidolars per token. */
export const ETRC_LAUNCH_PRICE = 100
/** Below this price, the coin migrates and the tokens are lost. */
export const ETRC_RUG_PRICE = 1

/** What Étron Muscle posts about his coin. */
export type EtronEvent = 'pump' | 'crash' | 'migration'

/** Drift and spread of the log-price per step. */
const DRIFT = -0.0005
const VOLATILITY = 0.02
/** Chance per step that Étron Muscle posts. */
const EVENT_CHANCE = 0.002

export interface EtronStep {
  readonly price: number
  readonly event?: EtronEvent
}

/** A normal draw from two uniform draws (Box-Muller). */
function gaussian(random: () => number): number {
  const u = Math.max(random(), 1e-12)
  const v = random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/**
 * Next price of the coin.
 *
 * @param price - Current price.
 * @param random - Source of randomness in [0, 1), for tests.
 */
export function nextPrice(price: number, random: () => number = Math.random): EtronStep {
  let next = price * Math.exp(DRIFT + VOLATILITY * gaussian(random))
  let event: EtronEvent | undefined
  if (random() < EVENT_CHANCE) {
    if (random() < 0.5) {
      event = 'pump'
      next *= 1.3 + random() * 0.5
    }
    else {
      event = 'crash'
      next *= 0.15 + random() * 0.25
    }
  }
  if (next < ETRC_RUG_PRICE)
    return { price: ETRC_LAUNCH_PRICE, event: 'migration' }
  return {
    price: Math.round(next * 100) / 100,
    ...(event
      ? { event }
      : {}),
  }
}

/** Tokens bought with an amount of Shlagidolars, after fees. */
export function tokensFor(amount: number, price: number): number {
  return (amount * (1 - ETRC_FEE)) / price
}

/** Shlagidolars received for selling tokens, after fees. */
export function proceedsFor(tokens: number, price: number): number {
  return Math.floor(tokens * price * (1 - ETRC_FEE))
}
